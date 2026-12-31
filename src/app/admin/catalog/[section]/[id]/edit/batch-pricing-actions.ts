"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminPaths } from "@/lib/admin-navigation";
import { batchPricingAdminSchema } from "@/lib/enrollment/pricing";
import { takaStringToPoisha } from "@/lib/money";
import { requireStaff } from "@/server/auth/require-staff";
import { createSupabaseAdminClient } from "@/server/supabase/clients";

export type BatchPricingActionState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};

const targetSchema = z.object({
  batchId: z.string().uuid(),
});

function parseOptionalPoisha(raw: FormDataEntryValue | null): bigint | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return takaStringToPoisha(trimmed);
}

function parseDhakaDateTimeInput(
  raw: FormDataEntryValue | null,
  inclusiveMinuteEnd = false
): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Accepts explicit ISO with offset or HTML datetime-local interpreted in Asia/Dhaka (+06:00)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    if (trimmed.length === 16) {
      return inclusiveMinuteEnd ? `${trimmed}:59+06:00` : `${trimmed}:00+06:00`;
    }
    return `${trimmed}+06:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T23:59:59+06:00`;
  }
  return trimmed;
}

export async function saveBatchPricing(
  input: z.input<typeof targetSchema>,
  _previous: BatchPricingActionState,
  form: FormData
): Promise<BatchPricingActionState> {
  const staff = await requireStaff("catalog:edit");
  const target = targetSchema.safeParse(input);
  if (!target.success) return { message: "Invalid batch identifier." };

  let regularFeePoisha: bigint;
  let earlyBirdFeePoisha: bigint | null;
  let bookingAmountPoisha: bigint | null;
  let earlyBirdInstallmentAmountPoisha: bigint | null;
  let regularInstallmentAmountPoisha: bigint | null;

  try {
    const regRaw = String(form.get("regularFeeBdt") ?? "").trim();
    if (!regRaw) return { message: "Enter the regular course fee in BDT." };
    regularFeePoisha = takaStringToPoisha(regRaw);
    earlyBirdFeePoisha = parseOptionalPoisha(form.get("earlyBirdFeeBdt"));
    bookingAmountPoisha = parseOptionalPoisha(form.get("bookingAmountBdt"));
    earlyBirdInstallmentAmountPoisha = parseOptionalPoisha(form.get("earlyBirdInstallmentBdt"));
    regularInstallmentAmountPoisha = parseOptionalPoisha(form.get("regularInstallmentBdt"));
  } catch {
    return {
      message: "Check the BDT monetary amounts. Enter whole Taka or up to two decimal places.",
    };
  }

  const candidate = {
    regularFeePoisha,
    earlyBirdFeePoisha,
    earlyBirdStartsAt: parseDhakaDateTimeInput(form.get("earlyBirdStartsAt")),
    earlyBirdEndsAt: parseDhakaDateTimeInput(form.get("earlyBirdEndsAt"), true),
    bookingEnabled: form.get("bookingEnabled") === "on" || form.get("bookingEnabled") === "true",
    bookingAmountPoisha,
    balanceDueAt: parseDhakaDateTimeInput(form.get("balanceDueAt"), false),
    fullPaymentEnabled:
      form.get("fullPaymentEnabled") === "on" || form.get("fullPaymentEnabled") === "true",
    installmentsEnabled:
      form.get("installmentsEnabled") === "on" || form.get("installmentsEnabled") === "true",
    earlyBirdInstallmentAmountPoisha,
    regularInstallmentAmountPoisha,
    installmentDueAt: parseDhakaDateTimeInput(form.get("installmentDueAt"), true),
    changeReason: String(form.get("changeReason") ?? ""),
    publishBookingLive: form.get("isAcceptingApplications") === "true",
  };

  const parsed = batchPricingAdminSchema.safeParse(candidate);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      message: parsed.error.issues[0]?.message ?? "Check the payment configuration fields.",
      fieldErrors,
    };
  }

  const v = parsed.data;
  const { data, error } = await createSupabaseAdminClient().rpc("publish_batch_pricing_version", {
    p_actor_id: staff.userId,
    p_batch_id: target.data.batchId,
    p_regular_fee_poisha: v.regularFeePoisha.toString(),
    p_early_bird_fee_poisha: v.earlyBirdFeePoisha !== null ? v.earlyBirdFeePoisha.toString() : null,
    p_early_bird_starts_at: v.earlyBirdStartsAt,
    p_early_bird_ends_at: v.earlyBirdEndsAt,
    p_booking_enabled: v.bookingEnabled,
    p_booking_amount_poisha:
      v.bookingAmountPoisha !== null ? v.bookingAmountPoisha.toString() : null,
    p_balance_due_at: v.balanceDueAt,
    p_full_payment_enabled: v.fullPaymentEnabled,
    p_installments_enabled: v.installmentsEnabled,
    p_early_bird_installment_poisha:
      v.earlyBirdInstallmentAmountPoisha !== null
        ? v.earlyBirdInstallmentAmountPoisha.toString()
        : null,
    p_regular_installment_poisha:
      v.regularInstallmentAmountPoisha !== null
        ? v.regularInstallmentAmountPoisha.toString()
        : null,
    p_installment_due_at: v.installmentDueAt,
    p_reason: v.changeReason,
    p_require_booking_deadline_if_live: true,
  });

  if (error) {
    if (["PGRST202", "42883"].includes(error.code ?? "")) {
      return {
        message:
          "Database migration 20261231100000_payment_redesign_obligations_and_pricing is required on this Supabase database before publishing versioned pricing.",
      };
    }
    return { message: "Payment configuration could not be saved. Try again shortly." };
  }
  if (!data || typeof data !== "object") {
    return { message: "Payment configuration could not be saved. Try again shortly." };
  }

  const rpc = data as { ok?: boolean; code?: string };
  if (!rpc.ok) {
    if (rpc.code === "BOOKING_DEADLINE_REQUIRED") {
      return {
        message:
          "Set the remaining balance deadline before enabling Paid Booking on an active intake.",
      };
    }
    return { message: `Configuration rejected (${rpc.code ?? "INVALID"}). Check all fields.` };
  }

  const path = `${adminPaths.batches}/${target.data.batchId}/edit`;
  revalidatePath(path);
  revalidatePath(adminPaths.batches);
  revalidatePath(adminPaths.courses);
  revalidatePath("/enroll");
  revalidatePath("/courses", "layout");
  redirect(`${path}?pricingSaved=1#batch-pricing`);
}
