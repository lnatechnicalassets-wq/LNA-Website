import { describe, expect, it } from "vitest";
import {
  batchPricingAdminSchema,
  computeDiscountSummary,
  deriveFallbackBatchPricingConfig,
  formatBdtLabel,
  formatDhakaCutoffDayMonth,
  formatDhakaDate,
  formatDhakaDayMonthTime,
  formatDhakaOfferEndDate,
  getCountdownParts,
  isEarlyBirdWindowActive,
  MTO_BATCH_1_CANONICAL_CONFIG,
  resolveBatchPricing,
  selectQuotedOption,
  type BatchPricingConfig,
} from "./pricing";

const mtoConfig: BatchPricingConfig = {
  id: "ver-mto-1",
  batchId: "batch-mto-2026-01",
  ...MTO_BATCH_1_CANONICAL_CONFIG,
};

describe("enrollment pricing and Asia/Dhaka cutoff rules", () => {
  it("quotes Early-Bird Booking (BDT 1,000 + BDT 6,500 due) and Full Payment (BDT 7,500) before 6 Jan 2027 00:00 +06:00", () => {
    const beforeCutoff = Date.parse("2027-01-05T23:59:59.000+06:00");
    const resolved = resolveBatchPricing(mtoConfig, beforeCutoff, { checkoutMode: "mock" });

    expect(resolved.isEarlyBirdActive).toBe(true);
    expect(resolved.pricingTier).toBe("early_bird");
    expect(resolved.effectiveTotalFeePoisha).toBe(750_000n);
    expect(resolved.options.map((o) => o.option)).toEqual(["booking", "full_payment"]);

    const booking = selectQuotedOption(resolved, "booking");
    expect(booking).toMatchObject({
      payTodayPoisha: 100_000n,
      totalFeePoisha: 750_000n,
      remainingBalancePoisha: 650_000n,
      balanceDueAt: null,
      liveCheckoutAllowed: true,
    });

    const full = selectQuotedOption(resolved, "full_payment");
    expect(full).toMatchObject({
      payTodayPoisha: 750_000n,
      totalFeePoisha: 750_000n,
      remainingBalancePoisha: 0n,
      liveCheckoutAllowed: true,
    });

    // Installments must stay disabled by default
    expect(selectQuotedOption(resolved, "installment")).toBeNull();
  });

  it("blocks live booking checkout when balanceDueAt is unset even during early-bird", () => {
    const beforeCutoff = Date.parse("2027-01-01T12:00:00.000+06:00");
    const resolved = resolveBatchPricing(mtoConfig, beforeCutoff, { checkoutMode: "live" });
    const booking = selectQuotedOption(resolved, "booking");
    expect(booking?.liveCheckoutAllowed).toBe(false);
    expect(booking?.liveBlockReason).toBe("BOOKING_DEADLINE_REQUIRED");

    const withDeadline = resolveBatchPricing(
      { ...mtoConfig, balanceDueAt: "2027-01-20T23:59:59+06:00" },
      beforeCutoff,
      { checkoutMode: "live" }
    );
    expect(selectQuotedOption(withDeadline, "booking")?.liveCheckoutAllowed).toBe(true);
  });

  it("switches cleanly to Regular BDT 12,500 at 2027-01-06T00:00:00+06:00 and drops early-bird booking", () => {
    const atCutoff = Date.parse("2027-01-06T00:00:00.000+06:00");
    expect(isEarlyBirdWindowActive(mtoConfig, atCutoff)).toBe(false);

    const resolved = resolveBatchPricing(mtoConfig, atCutoff, { checkoutMode: "live" });
    expect(resolved.isEarlyBirdActive).toBe(false);
    expect(resolved.pricingTier).toBe("regular");
    expect(resolved.effectiveTotalFeePoisha).toBe(1_250_000n);
    expect(resolved.options.map((o) => o.option)).toEqual(["full_payment"]);
    expect(selectQuotedOption(resolved, "booking")).toBeNull();
    expect(selectQuotedOption(resolved, "full_payment")?.payTodayPoisha).toBe(1_250_000n);
  });

  it("handles free courses and legacy batch fallbacks cleanly without hardcoded MTO values", () => {
    const freeConfig = deriveFallbackBatchPricingConfig({
      id: "batch-free",
      courseId: "irgp",
      batchNumber: 1,
      feePoisha: 0,
    });
    const resolvedFree = resolveBatchPricing(freeConfig);
    expect(resolvedFree.pricingTier).toBe("free");
    expect(resolvedFree.options).toHaveLength(1);
    expect(resolvedFree.options[0]?.option).toBe("free");
    expect(resolvedFree.options[0]?.payTodayPoisha).toBe(0n);

    const otherPaid = deriveFallbackBatchPricingConfig({
      id: "batch-other",
      courseId: "other-course",
      batchNumber: 2,
      feePoisha: 500_000,
    });
    const resolvedOther = resolveBatchPricing(otherPaid);
    expect(resolvedOther.effectiveTotalFeePoisha).toBe(500_000n);
    expect(resolvedOther.options.map((o) => o.option)).toEqual(["full_payment"]);
  });

  it("exposes installment option only when explicitly enabled with valid amounts", () => {
    const enabled = resolveBatchPricing(
      {
        ...mtoConfig,
        installmentsEnabled: true,
        earlyBirdInstallmentAmountPoisha: 350_000n,
        regularInstallmentAmountPoisha: 450_000n,
        installmentDueAt: "2027-01-25T23:59:59+06:00",
      },
      Date.parse("2027-01-03T10:00:00+06:00"),
      { checkoutMode: "live" }
    );
    const inst = selectQuotedOption(enabled, "installment");
    expect(inst?.payTodayPoisha).toBe(350_000n);
    expect(inst?.remainingBalancePoisha).toBe(400_000n);
    expect(inst?.liveCheckoutAllowed).toBe(true);
  });

  it("rejects publishing live booking without a deadline and formats Asia/Dhaka dates & BDT cleanly", () => {
    const invalid = batchPricingAdminSchema.safeParse({
      regularFeePoisha: 1_250_000n,
      earlyBirdFeePoisha: 750_000n,
      earlyBirdStartsAt: null,
      earlyBirdEndsAt: "2027-01-05T23:59:59.999+06:00",
      bookingEnabled: true,
      bookingAmountPoisha: 100_000n,
      balanceDueAt: null,
      fullPaymentEnabled: true,
      installmentsEnabled: false,
      earlyBirdInstallmentAmountPoisha: null,
      regularInstallmentAmountPoisha: null,
      installmentDueAt: null,
      changeReason: "Initial launch setup",
      publishBookingLive: true,
    });
    expect(invalid.success).toBe(false);

    expect(formatBdtLabel(100_000n)).toBe("BDT 1,000");
    expect(formatBdtLabel(650_000n)).toBe("BDT 6,500");
    expect(formatBdtLabel(0n)).toBe("BDT 0");
    expect(formatDhakaDate("2027-01-05T23:59:59.999+06:00")).toBe("5 January 2027");
    expect(formatDhakaDate("2027-01-06T00:00:00.000+06:00")).toBe("6 January 2027");
    expect(formatDhakaOfferEndDate("2027-01-05T23:59:59.999+06:00")).toBe("5 January 2027");
    expect(formatDhakaOfferEndDate("2027-01-06T00:00:00+06:00")).toBe("5 January 2027");
    expect(formatDhakaCutoffDayMonth("2027-01-05T23:59:59+06:00")).toBe("6 January");
    expect(formatDhakaDayMonthTime("2027-01-15T10:00:00+06:00")).toBe("15 January, 10 AM");
    expect(formatDhakaDayMonthTime("2027-01-15T14:30:00+06:00")).toBe("15 January, 2:30 PM");

    expect(computeDiscountSummary(1_250_000n, 750_000n)).toEqual({
      hasDiscount: true,
      savingsPoisha: 500_000n,
      discountPercent: 40n,
    });
    expect(computeDiscountSummary(1_000_000n, 750_000n)).toEqual({
      hasDiscount: true,
      savingsPoisha: 250_000n,
      discountPercent: 25n,
    });
    expect(computeDiscountSummary(1_250_000n, 1_250_000n)).toEqual({
      hasDiscount: false,
      savingsPoisha: 0n,
      discountPercent: 0n,
    });

    expect(
      getCountdownParts(
        "2027-01-05T23:59:59.000+06:00",
        Date.parse("2027-01-04T22:58:58.000+06:00")
      )
    ).toEqual({
      expired: false,
      days: "01",
      hours: "01",
      minutes: "01",
      seconds: "01",
    });
    expect(
      getCountdownParts(
        "2027-01-05T23:59:59.000+06:00",
        Date.parse("2027-01-06T00:00:00.000+06:00")
      )
    ).toEqual({
      expired: true,
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
    });
  });
});
