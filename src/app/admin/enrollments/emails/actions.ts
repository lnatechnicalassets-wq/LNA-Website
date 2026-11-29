"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emailOperationSchema, emailOperationMessages, emailQueuePath, type EmailActionState } from "@/lib/email-operations";
import { requireStaff } from "@/server/auth/require-staff";
import { createSupabaseAdminClient } from "@/server/supabase/clients";
import { runEmailWorker } from "@/server/email/worker";

export async function manageEmail(_previous: EmailActionState, form: FormData): Promise<EmailActionState> {
  const staff = await requireStaff("email:retry");
  const input = emailOperationSchema.safeParse({
    id: form.get("id"), revision: form.get("revision"), operation: form.get("operation"),
    reason: form.get("reason") ?? "", confirmed: form.get("confirmed") ?? "no",
  });
  if (!input.success) return { message: emailOperationMessages.review_required };
  const value = input.data;
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("manage_staff_email", {
      p_actor: staff.userId, p_id: value.id, p_revision: value.revision, p_operation: value.operation,
      p_reason: value.reason, p_confirmed: value.confirmed === "yes",
    });
    const result = z.object({ status: z.string(), id: z.string().uuid().optional() }).safeParse(data);
    revalidatePath(emailQueuePath);
    revalidatePath("/admin/enrollments", "layout");
    if (error || !result.success) return { message: emailOperationMessages.unavailable };
    if (result.data.status !== "ok") return { message: emailOperationMessages[result.data.status] ?? emailOperationMessages.unavailable };
    if (value.operation === "review") return { message: "Review recorded. No email was resent and the outcome remains unknown." };
    // Record the authorized intent before dispatch. A failed worker must not create a second intent.
    const work = await runEmailWorker({ ids: [result.data.id ?? value.id], admin }).catch(() => null);
    revalidatePath(emailQueuePath);
    if (work?.accepted) return { message: "Accepted by the provider. Delivery evidence appears separately." };
    if (work?.unknown) return { message: "The provider outcome is unknown. Do not retry automatically; review this record." };
    return { message: "Intent saved. Check the queue for configuration, quota, priority or failure details. No delivery is claimed." };
  } catch {
    return { message: emailOperationMessages.unavailable };
  }
}

export async function processEmailQueue(_previous: EmailActionState, form: FormData): Promise<EmailActionState> {
  const staff = await requireStaff("email:retry");
  const operation = z.enum(["send_pending", "retry_failed"]).safeParse(form.get("operation"));
  if (!operation.success) return { message: emailOperationMessages.invalid };
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("select_staff_email_work", { p_actor: staff.userId, p_operation: operation.data });
    const ids = z.array(z.string().uuid()).max(8).safeParse(data);
    if (error || !ids.success) return { message: emailOperationMessages.unavailable };
    const result = await runEmailWorker({ ids: ids.data, admin });
    revalidatePath(emailQueuePath);
    if (result.skipped) return { message: "Dispatch is disabled or its verified configuration is incomplete. No messages were sent." };
    return { message: `Checked ${result.checked}; accepted ${result.accepted}; unknown ${result.unknown}; deferred ${result.deferred}; failed ${result.failed}. Acceptance is not delivery.` };
  } catch { return { message: emailOperationMessages.unavailable }; }
}
