import { z } from "zod";
import type { Batch } from "@/lib/content/batches";

export const PAYMENT_OPTIONS = ["free", "booking", "full_payment", "installment"] as const;
export type PaymentOptionCode = (typeof PAYMENT_OPTIONS)[number];

export const PRICING_TIERS = [
  "free",
  "early_bird",
  "regular",
  "standard",
  "staff_override",
] as const;
export type PricingTier = (typeof PRICING_TIERS)[number];

export const FINANCIAL_STATUSES = [
  "not_required",
  "awaiting_payment",
  "payment_initiated",
  "pending_verification",
  "payment_failed",
  "payment_cancelled",
  "booking_confirmed",
  "partially_paid",
  "fully_paid",
  "balance_overdue",
  "review_hold",
  "adjusted",
] as const;
export type FinancialStatus = (typeof FINANCIAL_STATUSES)[number];

export interface InstallmentPart {
  sequence: number;
  label: string;
  amountPoisha: bigint;
  dueAt: string | null;
}

export interface BatchPricingConfig {
  id: string;
  batchId: string;
  versionNumber: number;
  regularFeePoisha: bigint;
  earlyBirdFeePoisha: bigint | null;
  earlyBirdStartsAt: string | null;
  earlyBirdEndsAt: string | null;
  bookingEnabled: boolean;
  bookingAmountPoisha: bigint | null;
  balanceDueAt: string | null;
  fullPaymentEnabled: boolean;
  installmentsEnabled: boolean;
  earlyBirdInstallmentAmountPoisha: bigint | null;
  regularInstallmentAmountPoisha: bigint | null;
  installmentDueAt: string | null;
  changeReason?: string | null;
}

export interface QuotedPaymentOption {
  option: PaymentOptionCode;
  pricingTier: PricingTier;
  payTodayPoisha: bigint;
  totalFeePoisha: bigint;
  remainingBalancePoisha: bigint;
  balanceDueAt: string | null;
  liveCheckoutAllowed: boolean;
  liveBlockReason: string | null;
}

export interface ResolvedBatchPricing {
  pricingVersionId: string | null;
  pricingVersionNumber: number;
  pricingTier: PricingTier;
  isEarlyBirdActive: boolean;
  earlyBirdFeePoisha: bigint | null;
  regularFeePoisha: bigint;
  effectiveTotalFeePoisha: bigint;
  earlyBirdEndsAt: string | null;
  bookingEnabled: boolean;
  bookingAmountPoisha: bigint | null;
  balanceDueAt: string | null;
  fullPaymentEnabled: boolean;
  installmentsEnabled: boolean;
  options: QuotedPaymentOption[];
}

export const MTO_BATCH_1_CANONICAL_CONFIG: Omit<BatchPricingConfig, "id" | "batchId"> = {
  versionNumber: 1,
  regularFeePoisha: 1_250_000n,
  earlyBirdFeePoisha: 750_000n,
  earlyBirdStartsAt: null,
  earlyBirdEndsAt: "2027-01-05T23:59:59.999+06:00",
  bookingEnabled: true,
  bookingAmountPoisha: 100_000n,
  balanceDueAt: null,
  fullPaymentEnabled: true,
  installmentsEnabled: false,
  earlyBirdInstallmentAmountPoisha: 350_000n,
  regularInstallmentAmountPoisha: 450_000n,
  installmentDueAt: null,
};

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isEarlyBirdWindowActive(
  config: Pick<
    BatchPricingConfig,
    "earlyBirdFeePoisha" | "regularFeePoisha" | "earlyBirdStartsAt" | "earlyBirdEndsAt"
  >,
  nowMs: number = Date.now()
): boolean {
  if (config.earlyBirdFeePoisha === null || config.earlyBirdFeePoisha >= config.regularFeePoisha) {
    return false;
  }
  const startMs = parseTimestampMs(config.earlyBirdStartsAt);
  if (startMs !== null && nowMs < startMs) return false;
  const endMs = parseTimestampMs(config.earlyBirdEndsAt);
  if (endMs !== null && nowMs > endMs) return false;
  return true;
}

export function deriveFallbackBatchPricingConfig(
  batch: Pick<Batch, "id" | "courseId" | "batchNumber" | "feePoisha" | "discountFeePoisha">
): BatchPricingConfig {
  const regularFeePoisha = BigInt(batch.feePoisha);
  const discountFeePoisha =
    batch.discountFeePoisha !== undefined && batch.discountFeePoisha !== null
      ? BigInt(batch.discountFeePoisha)
      : null;

  return {
    id: `fallback-${batch.id}`,
    batchId: batch.id,
    versionNumber: 1,
    regularFeePoisha,
    earlyBirdFeePoisha:
      discountFeePoisha !== null && discountFeePoisha < regularFeePoisha ? discountFeePoisha : null,
    earlyBirdStartsAt: null,
    earlyBirdEndsAt: null,
    bookingEnabled: false,
    bookingAmountPoisha: null,
    balanceDueAt: null,
    fullPaymentEnabled: true,
    installmentsEnabled: false,
    earlyBirdInstallmentAmountPoisha: null,
    regularInstallmentAmountPoisha: null,
    installmentDueAt: null,
  };
}

export function resolveBatchPricing(
  config: BatchPricingConfig,
  nowMs: number = Date.now(),
  options: { checkoutMode?: "closed" | "mock" | "live" } = {}
): ResolvedBatchPricing {
  const isLiveMode = options.checkoutMode === "live";
  const isFreeCourse =
    config.regularFeePoisha === 0n &&
    (config.earlyBirdFeePoisha === null || config.earlyBirdFeePoisha === 0n);

  if (isFreeCourse) {
    return {
      pricingVersionId: config.id.startsWith("fallback-") ? null : config.id,
      pricingVersionNumber: config.versionNumber,
      pricingTier: "free",
      isEarlyBirdActive: false,
      earlyBirdFeePoisha: null,
      regularFeePoisha: 0n,
      effectiveTotalFeePoisha: 0n,
      earlyBirdEndsAt: null,
      bookingEnabled: false,
      bookingAmountPoisha: null,
      balanceDueAt: null,
      fullPaymentEnabled: false,
      installmentsEnabled: false,
      options: [
        {
          option: "free",
          pricingTier: "free",
          payTodayPoisha: 0n,
          totalFeePoisha: 0n,
          remainingBalancePoisha: 0n,
          balanceDueAt: null,
          liveCheckoutAllowed: true,
          liveBlockReason: null,
        },
      ],
    };
  }

  const earlyBirdActive = isEarlyBirdWindowActive(config, nowMs);
  const pricingTier: PricingTier = earlyBirdActive
    ? "early_bird"
    : config.earlyBirdFeePoisha !== null && config.earlyBirdEndsAt !== null
      ? "regular"
      : "standard";
  const effectiveTotalFeePoisha =
    earlyBirdActive && config.earlyBirdFeePoisha !== null
      ? config.earlyBirdFeePoisha
      : config.regularFeePoisha;

  const quotedOptions: QuotedPaymentOption[] = [];

  // Early-bird booking is only offered when early-bird is active (or booking has explicit positive amount < total fee)
  const bookingEligible =
    config.bookingEnabled &&
    config.bookingAmountPoisha !== null &&
    config.bookingAmountPoisha > 0n &&
    config.bookingAmountPoisha < effectiveTotalFeePoisha &&
    (earlyBirdActive || config.earlyBirdEndsAt === null);

  if (bookingEligible && config.bookingAmountPoisha !== null) {
    const missingDeadline = config.balanceDueAt === null;
    const liveBlocked = isLiveMode && missingDeadline;
    quotedOptions.push({
      option: "booking",
      pricingTier,
      payTodayPoisha: config.bookingAmountPoisha,
      totalFeePoisha: effectiveTotalFeePoisha,
      remainingBalancePoisha: effectiveTotalFeePoisha - config.bookingAmountPoisha,
      balanceDueAt: config.balanceDueAt,
      liveCheckoutAllowed: !liveBlocked,
      liveBlockReason: liveBlocked ? "BOOKING_DEADLINE_REQUIRED" : null,
    });
  }

  if (config.fullPaymentEnabled && effectiveTotalFeePoisha > 0n) {
    quotedOptions.push({
      option: "full_payment",
      pricingTier,
      payTodayPoisha: effectiveTotalFeePoisha,
      totalFeePoisha: effectiveTotalFeePoisha,
      remainingBalancePoisha: 0n,
      balanceDueAt: null,
      liveCheckoutAllowed: true,
      liveBlockReason: null,
    });
  }

  const installmentFirstAmount = earlyBirdActive
    ? config.earlyBirdInstallmentAmountPoisha
    : config.regularInstallmentAmountPoisha;
  if (
    config.installmentsEnabled &&
    installmentFirstAmount !== null &&
    installmentFirstAmount > 0n &&
    installmentFirstAmount < effectiveTotalFeePoisha
  ) {
    const missingDeadline = config.installmentDueAt === null;
    const liveBlocked = isLiveMode && missingDeadline;
    quotedOptions.push({
      option: "installment",
      pricingTier,
      payTodayPoisha: installmentFirstAmount,
      totalFeePoisha: effectiveTotalFeePoisha,
      remainingBalancePoisha: effectiveTotalFeePoisha - installmentFirstAmount,
      balanceDueAt: config.installmentDueAt,
      liveCheckoutAllowed: !liveBlocked,
      liveBlockReason: liveBlocked ? "INSTALLMENT_DEADLINE_REQUIRED" : null,
    });
  }

  return {
    pricingVersionId: config.id.startsWith("fallback-") ? null : config.id,
    pricingVersionNumber: config.versionNumber,
    pricingTier,
    isEarlyBirdActive: earlyBirdActive,
    earlyBirdFeePoisha: config.earlyBirdFeePoisha,
    regularFeePoisha: config.regularFeePoisha,
    effectiveTotalFeePoisha,
    earlyBirdEndsAt: config.earlyBirdEndsAt,
    bookingEnabled: bookingEligible,
    bookingAmountPoisha: bookingEligible ? config.bookingAmountPoisha : null,
    balanceDueAt: config.balanceDueAt,
    fullPaymentEnabled: config.fullPaymentEnabled,
    installmentsEnabled: config.installmentsEnabled,
    options: quotedOptions,
  };
}

export function selectQuotedOption(
  resolved: ResolvedBatchPricing,
  requestedOption: PaymentOptionCode
): QuotedPaymentOption | null {
  return resolved.options.find((item) => item.option === requestedOption) ?? null;
}

/**
 * Formats an integer poisha figure using pure BDT formatting without decimals when whole.
 * For clean screen display matching the admissions UI ("BDT 1,000" / "BDT 7,500" / "BDT 0").
 */
export function formatBdtLabel(poishaInput: number | bigint | string): string {
  const poisha = typeof poishaInput === "bigint" ? poishaInput : BigInt(poishaInput);
  const negative = poisha < 0n;
  const abs = negative ? -poisha : poisha;
  const taka = abs / 100n;
  const rem = abs % 100n;
  const grouped = taka.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const prefix = negative ? "-BDT " : "BDT ";
  if (rem === 0n) return `${prefix}${grouped}`;
  return `${prefix}${grouped}.${rem < 10n ? `0${rem.toString()}` : rem.toString()}`;
}

/**
 * Formats ISO dates in Asia/Dhaka using D Month YYYY (e.g. "5 January 2027").
 */
export function formatDhakaDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(ms));
}

/**
 * Formats an inclusive offer end date in Asia/Dhaka ("5 January 2027").
 * Handles midnight 00:00:00+06:00 cutoffs as the ending of the previous day cleanly.
 */
export function formatDhakaOfferEndDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const dhaka = new Date(ms + 6 * 60 * 60 * 1000);
  const adjustedMs =
    dhaka.getUTCHours() === 0 && dhaka.getUTCMinutes() === 0 && dhaka.getUTCSeconds() === 0
      ? ms - 1
      : ms;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(adjustedMs));
}

/**
 * Formats the next calendar cutoff day/month in Asia/Dhaka ("6 January").
 * Works consistently whether the stored end timestamp is 23:59:59+06:00 or 00:00:00+06:00.
 */
export function formatDhakaCutoffDayMonth(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Dhaka",
  }).format(new Date(ms + 60_000));
}

/**
 * Formats a deadline timestamp in Asia/Dhaka using concise day, month, and 12h clock
 * (e.g. "15 January, 10 AM" or "15 January, 10:30 AM").
 */
export function formatDhakaDayMonthTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const dateLabel = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Dhaka",
  }).format(new Date(ms));
  const dhaka = new Date(ms + 6 * 60 * 60 * 1000);
  const h24 = dhaka.getUTCHours();
  const min = dhaka.getUTCMinutes();
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const timePart =
    min === 0 ? `${h12} ${period}` : `${h12}:${String(min).padStart(2, "0")} ${period}`;
  return `${dateLabel}, ${timePart}`;
}

export interface DiscountSummary {
  hasDiscount: boolean;
  savingsPoisha: bigint;
  discountPercent: bigint;
}

/**
 * Computes integer-only savings and percentage off regular course tuition.
 */
export function computeDiscountSummary(
  regularFeePoisha: bigint,
  totalFeePoisha: bigint
): DiscountSummary {
  if (regularFeePoisha <= 0n || totalFeePoisha >= regularFeePoisha) {
    return { hasDiscount: false, savingsPoisha: 0n, discountPercent: 0n };
  }
  const savingsPoisha = regularFeePoisha - totalFeePoisha;
  const discountPercent = (savingsPoisha * 100n + regularFeePoisha / 2n) / regularFeePoisha;
  return { hasDiscount: true, savingsPoisha, discountPercent };
}

export interface CountdownParts {
  expired: boolean;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
}

/**
 * Splits remaining time before an authoritative ISO expiry into zero-padded D/H/M/S segments.
 */
export function getCountdownParts(
  endIso: string | null | undefined,
  nowMs: number
): CountdownParts | null {
  if (!endIso) return null;
  const endMs = Date.parse(endIso);
  if (!Number.isFinite(endMs)) return null;
  const diffMs = endMs - nowMs;
  if (diffMs <= 0) {
    return { expired: true, days: "00", hours: "00", minutes: "00", seconds: "00" };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return {
    expired: false,
    days: String(days).padStart(2, "0"),
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
  };
}

export const batchPricingAdminSchema = z
  .object({
    regularFeePoisha: z.bigint().min(0n),
    earlyBirdFeePoisha: z.bigint().min(0n).nullable(),
    earlyBirdStartsAt: z.string().datetime({ offset: true }).nullable(),
    earlyBirdEndsAt: z.string().datetime({ offset: true }).nullable(),
    bookingEnabled: z.boolean(),
    bookingAmountPoisha: z.bigint().positive().nullable(),
    balanceDueAt: z.string().datetime({ offset: true }).nullable(),
    fullPaymentEnabled: z.boolean(),
    installmentsEnabled: z.boolean(),
    earlyBirdInstallmentAmountPoisha: z.bigint().positive().nullable(),
    regularInstallmentAmountPoisha: z.bigint().positive().nullable(),
    installmentDueAt: z.string().datetime({ offset: true }).nullable(),
    changeReason: z.string().trim().min(3).max(400),
    publishBookingLive: z.boolean().default(false),
  })
  .superRefine((val, ctx) => {
    if (val.earlyBirdFeePoisha !== null && val.earlyBirdFeePoisha > val.regularFeePoisha) {
      ctx.addIssue({
        code: "custom",
        path: ["earlyBirdFeePoisha"],
        message: "Early-bird fee cannot exceed the regular course fee.",
      });
    }
    if (val.earlyBirdStartsAt && val.earlyBirdEndsAt) {
      if (Date.parse(val.earlyBirdEndsAt) <= Date.parse(val.earlyBirdStartsAt)) {
        ctx.addIssue({
          code: "custom",
          path: ["earlyBirdEndsAt"],
          message: "Early-bird end time must be after the start time.",
        });
      }
    }
    const minTotal = val.earlyBirdFeePoisha ?? val.regularFeePoisha;
    if (val.bookingEnabled) {
      if (val.bookingAmountPoisha === null || val.bookingAmountPoisha <= 0n) {
        ctx.addIssue({
          code: "custom",
          path: ["bookingAmountPoisha"],
          message: "Enter a positive booking amount in BDT.",
        });
      } else if (minTotal > 0n && val.bookingAmountPoisha >= minTotal) {
        ctx.addIssue({
          code: "custom",
          path: ["bookingAmountPoisha"],
          message: "Booking amount must be less than the total course fee.",
        });
      }
      if (val.publishBookingLive && !val.balanceDueAt) {
        ctx.addIssue({
          code: "custom",
          path: ["balanceDueAt"],
          message: "Set a remaining balance deadline before publishing paid booking.",
        });
      }
    }
    if (val.installmentsEnabled) {
      if (val.earlyBirdFeePoisha !== null && val.earlyBirdInstallmentAmountPoisha === null) {
        ctx.addIssue({
          code: "custom",
          path: ["earlyBirdInstallmentAmountPoisha"],
          message: "Enter an early-bird first installment amount.",
        });
      }
      if (val.regularFeePoisha > 0n && val.regularInstallmentAmountPoisha === null) {
        ctx.addIssue({
          code: "custom",
          path: ["regularInstallmentAmountPoisha"],
          message: "Enter a regular first installment amount.",
        });
      }
      if (
        val.earlyBirdInstallmentAmountPoisha !== null &&
        val.earlyBirdFeePoisha !== null &&
        val.earlyBirdInstallmentAmountPoisha >= val.earlyBirdFeePoisha
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["earlyBirdInstallmentAmountPoisha"],
          message: "Installment amount must be less than the early-bird total fee.",
        });
      }
      if (
        val.regularInstallmentAmountPoisha !== null &&
        val.regularFeePoisha > 0n &&
        val.regularInstallmentAmountPoisha >= val.regularFeePoisha
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["regularInstallmentAmountPoisha"],
          message: "Installment amount must be less than the regular total fee.",
        });
      }
      if (!val.installmentDueAt) {
        ctx.addIssue({
          code: "custom",
          path: ["installmentDueAt"],
          message: "Set an installment remaining-balance deadline before enabling installments.",
        });
      }
    }
    if (
      val.regularFeePoisha > 0n &&
      !val.fullPaymentEnabled &&
      !val.bookingEnabled &&
      !val.installmentsEnabled
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["fullPaymentEnabled"],
        message: "Enable at least one payment option for a paid batch.",
      });
    }
  });
