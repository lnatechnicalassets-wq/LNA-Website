import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  deriveFallbackBatchPricingConfig,
  MTO_BATCH_1_CANONICAL_CONFIG,
  type BatchPricingConfig,
} from "@/lib/enrollment/pricing";
import type { Batch } from "@/lib/content/batches";
import { AppError } from "@/lib/errors";
import { createSupabaseAdminClient } from "@/server/supabase/clients";

const pricingRowSchema = z.object({
  id: z.string().uuid(),
  batch_id: z.string().uuid(),
  version_number: z.number().int().positive(),
  is_current: z.boolean(),
  regular_fee_poisha: z.union([z.number(), z.string()]).transform((v) => BigInt(v)),
  early_bird_fee_poisha: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : BigInt(v))),
  early_bird_starts_at: z.string().nullable(),
  early_bird_ends_at: z.string().nullable(),
  booking_enabled: z.boolean(),
  booking_amount_poisha: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : BigInt(v))),
  balance_due_at: z.string().nullable(),
  full_payment_enabled: z.boolean(),
  installments_enabled: z.boolean(),
  early_bird_installment_poisha: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : BigInt(v))),
  regular_installment_poisha: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : BigInt(v))),
  installment_due_at: z.string().nullable(),
  change_reason: z.string().nullable(),
  created_at: z.string(),
});

function rowToPricingConfig(row: z.infer<typeof pricingRowSchema>): BatchPricingConfig {
  return {
    id: row.id,
    batchId: row.batch_id,
    versionNumber: row.version_number,
    regularFeePoisha: row.regular_fee_poisha,
    earlyBirdFeePoisha: row.early_bird_fee_poisha,
    earlyBirdStartsAt: row.early_bird_starts_at,
    earlyBirdEndsAt: row.early_bird_ends_at,
    bookingEnabled: row.booking_enabled,
    bookingAmountPoisha: row.booking_amount_poisha,
    balanceDueAt: row.balance_due_at,
    fullPaymentEnabled: row.full_payment_enabled,
    installmentsEnabled: row.installments_enabled,
    earlyBirdInstallmentAmountPoisha: row.early_bird_installment_poisha,
    regularInstallmentAmountPoisha: row.regular_installment_poisha,
    installmentDueAt: row.installment_due_at,
    changeReason: row.change_reason,
  };
}

export interface BatchPricingHistoryItem {
  id: string;
  versionNumber: number;
  isCurrent: boolean;
  regularFeePoisha: string;
  earlyBirdFeePoisha: string | null;
  earlyBirdEndsAt: string | null;
  bookingEnabled: boolean;
  bookingAmountPoisha: string | null;
  balanceDueAt: string | null;
  installmentsEnabled: boolean;
  changeReason: string | null;
  createdAt: string;
}

export interface BatchPricingWorkspaceData {
  batchId: string;
  isAcceptingApplications: boolean;
  migrationReady?: boolean;
  current: {
    versionNumber: number;
    regularFeePoisha: string;
    earlyBirdFeePoisha: string | null;
    earlyBirdStartsAt: string | null;
    earlyBirdEndsAt: string | null;
    bookingEnabled: boolean;
    bookingAmountPoisha: string | null;
    balanceDueAt: string | null;
    fullPaymentEnabled: boolean;
    installmentsEnabled: boolean;
    earlyBirdInstallmentAmountPoisha: string | null;
    regularInstallmentAmountPoisha: string | null;
    installmentDueAt: string | null;
  };
  history: BatchPricingHistoryItem[];
}

export async function loadBatchPricingWorkspace(
  batchId: string,
  adminOverride?: SupabaseClient
): Promise<BatchPricingWorkspaceData | null> {
  const admin = adminOverride ?? createSupabaseAdminClient();
  const { data: batchRow, error: batchError } = await admin
    .from("batches")
    .select(
      "id, slug, course_id, batch_number, fee_poisha, discount_fee_poisha, status, accept_applications"
    )
    .eq("id", batchId)
    .is("archived_at", null)
    .maybeSingle();

  if (batchError || !batchRow) {
    if (batchError) {
      throw new AppError(
        "Unable to load batch pricing workspace.",
        "ADMIN_PRICING_UNAVAILABLE",
        503
      );
    }
    return null;
  }

  const { data: versions, error: versionsError } = await admin
    .from("batch_pricing_versions")
    .select(
      "id, batch_id, version_number, is_current, regular_fee_poisha, early_bird_fee_poisha, early_bird_starts_at, early_bird_ends_at, booking_enabled, booking_amount_poisha, balance_due_at, full_payment_enabled, installments_enabled, early_bird_installment_poisha, regular_installment_poisha, installment_due_at, change_reason, created_at"
    )
    .eq("batch_id", batchId)
    .order("version_number", { ascending: false })
    .limit(20);

  const migrationMissing = Boolean(
    versionsError && ["42P01", "PGRST205"].includes(versionsError.code ?? "")
  );
  if (versionsError && !migrationMissing) {
    throw new AppError("Unable to load batch pricing versions.", "ADMIN_PRICING_UNAVAILABLE", 503);
  }

  const parsedVersions = versions ? z.array(pricingRowSchema).safeParse(versions) : null;
  const rows = parsedVersions?.success ? parsedVersions.data : [];
  const currentRow = rows.find((r) => r.is_current) ?? rows[0];
  const currentConfig = currentRow
    ? rowToPricingConfig(currentRow)
    : batchRow.slug === "batch-mto-2026-01"
      ? {
          id: "fallback-batch-mto-2026-01",
          batchId: String(batchRow.id),
          ...MTO_BATCH_1_CANONICAL_CONFIG,
        }
      : deriveFallbackBatchPricingConfig({
          id: String(batchRow.id),
          courseId: String(batchRow.course_id),
          batchNumber: Number(batchRow.batch_number),
          feePoisha: Number(batchRow.fee_poisha),
          discountFeePoisha:
            batchRow.discount_fee_poisha !== null && batchRow.discount_fee_poisha !== undefined
              ? Number(batchRow.discount_fee_poisha)
              : undefined,
        });

  const isAcceptingApplications =
    batchRow.accept_applications === null || batchRow.accept_applications === undefined
      ? batchRow.status === "open_for_enrollment"
      : Boolean(batchRow.accept_applications) &&
        ["upcoming", "open_for_enrollment", "in_progress"].includes(String(batchRow.status));

  return {
    batchId: String(batchRow.id),
    isAcceptingApplications,
    migrationReady: !migrationMissing,
    current: {
      versionNumber: currentConfig.versionNumber,
      regularFeePoisha: currentConfig.regularFeePoisha.toString(),
      earlyBirdFeePoisha:
        currentConfig.earlyBirdFeePoisha !== null
          ? currentConfig.earlyBirdFeePoisha.toString()
          : null,
      earlyBirdStartsAt: currentConfig.earlyBirdStartsAt,
      earlyBirdEndsAt: currentConfig.earlyBirdEndsAt,
      bookingEnabled: currentConfig.bookingEnabled,
      bookingAmountPoisha:
        currentConfig.bookingAmountPoisha !== null
          ? currentConfig.bookingAmountPoisha.toString()
          : null,
      balanceDueAt: currentConfig.balanceDueAt,
      fullPaymentEnabled: currentConfig.fullPaymentEnabled,
      installmentsEnabled: currentConfig.installmentsEnabled,
      earlyBirdInstallmentAmountPoisha:
        currentConfig.earlyBirdInstallmentAmountPoisha !== null
          ? currentConfig.earlyBirdInstallmentAmountPoisha.toString()
          : null,
      regularInstallmentAmountPoisha:
        currentConfig.regularInstallmentAmountPoisha !== null
          ? currentConfig.regularInstallmentAmountPoisha.toString()
          : null,
      installmentDueAt: currentConfig.installmentDueAt,
    },
    history: rows.map((row) => ({
      id: row.id,
      versionNumber: row.version_number,
      isCurrent: row.is_current,
      regularFeePoisha: row.regular_fee_poisha.toString(),
      earlyBirdFeePoisha:
        row.early_bird_fee_poisha !== null ? row.early_bird_fee_poisha.toString() : null,
      earlyBirdEndsAt: row.early_bird_ends_at,
      bookingEnabled: row.booking_enabled,
      bookingAmountPoisha:
        row.booking_amount_poisha !== null ? row.booking_amount_poisha.toString() : null,
      balanceDueAt: row.balance_due_at,
      installmentsEnabled: row.installments_enabled,
      changeReason: row.change_reason,
      createdAt: row.created_at,
    })),
  };
}

export interface SerializedBatchPricingConfig {
  id: string;
  batchId: string;
  versionNumber: number;
  regularFeePoisha: string;
  earlyBirdFeePoisha: string | null;
  earlyBirdStartsAt: string | null;
  earlyBirdEndsAt: string | null;
  bookingEnabled: boolean;
  bookingAmountPoisha: string | null;
  balanceDueAt: string | null;
  fullPaymentEnabled: boolean;
  installmentsEnabled: boolean;
  earlyBirdInstallmentAmountPoisha: string | null;
  regularInstallmentAmountPoisha: string | null;
  installmentDueAt: string | null;
}

export function serializeBatchPricingConfig(
  config: BatchPricingConfig
): SerializedBatchPricingConfig {
  return {
    id: config.id,
    batchId: config.batchId,
    versionNumber: config.versionNumber,
    regularFeePoisha: config.regularFeePoisha.toString(),
    earlyBirdFeePoisha:
      config.earlyBirdFeePoisha !== null ? config.earlyBirdFeePoisha.toString() : null,
    earlyBirdStartsAt: config.earlyBirdStartsAt,
    earlyBirdEndsAt: config.earlyBirdEndsAt,
    bookingEnabled: config.bookingEnabled,
    bookingAmountPoisha:
      config.bookingAmountPoisha !== null ? config.bookingAmountPoisha.toString() : null,
    balanceDueAt: config.balanceDueAt,
    fullPaymentEnabled: config.fullPaymentEnabled,
    installmentsEnabled: config.installmentsEnabled,
    earlyBirdInstallmentAmountPoisha:
      config.earlyBirdInstallmentAmountPoisha !== null
        ? config.earlyBirdInstallmentAmountPoisha.toString()
        : null,
    regularInstallmentAmountPoisha:
      config.regularInstallmentAmountPoisha !== null
        ? config.regularInstallmentAmountPoisha.toString()
        : null,
    installmentDueAt: config.installmentDueAt,
  };
}

/**
 * Loads current BatchPricingConfig entries for public course batches, gracefully falling
 * back to batches.fee_poisha/discount_fee_poisha when M34 pricing versions are absent.
 */
export async function loadBatchPricingConfigsMap(
  batches: readonly Batch[],
  adminOverride?: SupabaseClient
): Promise<Record<string, BatchPricingConfig>> {
  const result: Record<string, BatchPricingConfig> = {};
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const dbUuidToOutputKey = new Map<string, string>();
  const slugKeys: string[] = [];

  for (const batch of batches) {
    if (batch.id === "batch-mto-2026-01") {
      result[batch.id] = {
        id: "fallback-batch-mto-2026-01",
        batchId: batch.id,
        ...MTO_BATCH_1_CANONICAL_CONFIG,
      };
    } else {
      result[batch.id] = deriveFallbackBatchPricingConfig(batch);
    }

    if (uuidPattern.test(batch.id)) {
      dbUuidToOutputKey.set(batch.id, batch.id);
    } else {
      slugKeys.push(batch.id);
    }
  }

  try {
    const admin = adminOverride ?? createSupabaseAdminClient();
    if (slugKeys.length > 0) {
      const { data: slugRows, error: slugErr } = await admin
        .from("batches")
        .select("id, slug")
        .in("slug", slugKeys)
        .is("archived_at", null);

      if (!slugErr && Array.isArray(slugRows)) {
        for (const row of slugRows) {
          if (row && typeof row.id === "string" && typeof row.slug === "string") {
            dbUuidToOutputKey.set(row.id, row.slug);
          }
        }
      }
    }

    const dbUuids = [...dbUuidToOutputKey.keys()];
    if (dbUuids.length === 0) return result;

    const { data, error } = await admin
      .from("batch_pricing_versions")
      .select(
        "id, batch_id, version_number, is_current, regular_fee_poisha, early_bird_fee_poisha, early_bird_starts_at, early_bird_ends_at, booking_enabled, booking_amount_poisha, balance_due_at, full_payment_enabled, installments_enabled, early_bird_installment_poisha, regular_installment_poisha, installment_due_at, change_reason, created_at"
      )
      .in("batch_id", dbUuids)
      .eq("is_current", true);

    if (error || !data) return result;
    const parsed = z.array(pricingRowSchema).safeParse(data);
    if (!parsed.success) return result;
    for (const row of parsed.data) {
      const outputKey = dbUuidToOutputKey.get(row.batch_id);
      if (outputKey) {
        result[outputKey] = {
          ...rowToPricingConfig(row),
          batchId: outputKey,
        };
      }
    }
  } catch {
    // Non-fatal fallback keeps legacy batches operational
  }
  return result;
}
