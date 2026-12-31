// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MTO_BATCH_1_CANONICAL_CONFIG, resolveBatchPricing } from "@/lib/enrollment/pricing";
import {
  loadBatchPricingConfigsMap,
  loadBatchPricingWorkspace,
} from "@/server/admin/batch-pricing";
import { saveBatchPricing } from "@/app/admin/catalog/[section]/[id]/edit/batch-pricing-actions";
import { startEnrollmentCheckout } from "@/server/enrollment/service";
import { requireStaff } from "@/server/auth/require-staff";
import { createSupabaseAdminClient } from "@/server/supabase/clients";

vi.mock("@/server/auth/require-staff", () => ({ requireStaff: vi.fn() }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

const MTO_UUID = "31e3f84e-e426-49d8-bc14-ff93d016ffb6";
const MTO_SLUG = "batch-mto-2026-01";
const MTO_COURSE_UUID = "5c4107d0-a460-4e76-99ff-30d23065a187";

const PUBLIC_MTO_BATCH: Parameters<typeof loadBatchPricingConfigsMap>[0][number] = {
  id: MTO_SLUG,
  courseId: "mto-readiness",
  batchNumber: 1,
  name: "MTO Readiness Batch 1",
  startDate: "2026-12-01",
  endDate: "2027-01-31",
  scheduleDescription: "16 Sessions (1.5h each)",
  capacity: 30,
  enrolledCount: 18,
  seatHoldDurationMinutes: 30,
  feePoisha: 750000,
  status: "open_for_enrollment",
  venue: "Designated Executive Venue, Dhaka",
  provenance: {
    class: "B",
    verified: false,
    source: "Isolated non-production verification fixture",
    verifiedBy: null,
    verifiedOn: null,
  },
};

function createIsolatedNonProdDb(options: { migrationApplied: boolean }) {
  const versions: Array<Record<string, unknown>> = options.migrationApplied
    ? [
        {
          id: "11111111-1111-4111-8111-111111111001",
          batch_id: MTO_UUID,
          version_number: 1,
          is_current: true,
          regular_fee_poisha: 1250000,
          early_bird_fee_poisha: 750000,
          early_bird_starts_at: null,
          early_bird_ends_at: "2027-01-05T23:59:59.999+06:00",
          booking_enabled: true,
          booking_amount_poisha: 100000,
          balance_due_at: null,
          full_payment_enabled: true,
          installments_enabled: false,
          early_bird_installment_poisha: null,
          regular_installment_poisha: null,
          installment_due_at: null,
          change_reason: "Initial baseline version with unconfirmed balance deadline",
          created_at: "2026-12-30T00:00:00Z",
        },
      ]
    : [];

  const enrollmentsCreated: Array<Record<string, unknown>> = [];

  const db = {
    from(table: string) {
      if (table === "batches") {
        return {
          select() {
            const chain = {
              in(_col: string, slugs: string[]) {
                const matched = slugs.includes(MTO_SLUG)
                  ? [
                      {
                        id: MTO_UUID,
                        slug: MTO_SLUG,
                        course_id: MTO_COURSE_UUID,
                        batch_number: 1,
                        fee_poisha: 1250000,
                        discount_fee_poisha: 750000,
                        status: "open_for_enrollment",
                        accept_applications: true,
                      },
                    ]
                  : [];
                return {
                  is: async () => ({ data: matched, error: null }),
                };
              },
              eq(_col: string, id: string) {
                return {
                  is() {
                    return {
                      maybeSingle: async () => ({
                        data:
                          id === MTO_UUID
                            ? {
                                id: MTO_UUID,
                                slug: MTO_SLUG,
                                course_id: MTO_COURSE_UUID,
                                batch_number: 1,
                                fee_poisha: 1250000,
                                discount_fee_poisha: 750000,
                                status: "open_for_enrollment",
                                accept_applications: true,
                              }
                            : null,
                        error: null,
                      }),
                    };
                  },
                };
              },
            };
            return chain;
          },
        };
      }

      if (table === "batch_pricing_versions") {
        return {
          select() {
            const filter = {
              batchIds: null as string[] | null,
              onlyCurrent: false,
            };
            const execute = () => {
              if (!options.migrationApplied) {
                return {
                  data: null,
                  error: {
                    code: "PGRST205",
                    message: "Could not find the table 'public.batch_pricing_versions'",
                  },
                };
              }
              const rows = versions
                .filter((v) => !filter.batchIds || filter.batchIds.includes(String(v.batch_id)))
                .filter((v) => !filter.onlyCurrent || v.is_current === true)
                .sort((a, b) => Number(b.version_number) - Number(a.version_number));
              return { data: rows, error: null };
            };
            const builder = {
              in(_col: string, ids: string[]) {
                filter.batchIds = ids;
                return builder;
              },
              eq(col: string, val: unknown) {
                if (col === "batch_id") filter.batchIds = [String(val)];
                if (col === "is_current") filter.onlyCurrent = Boolean(val);
                return builder;
              },
              order() {
                return builder;
              },
              limit() {
                return Promise.resolve(execute());
              },
              then(resolve: (val: unknown) => void) {
                return Promise.resolve(execute()).then(resolve);
              },
            };
            return builder;
          },
        };
      }

      if (table === "payment_attempts") {
        return {
          update(payload: Record<string, unknown>) {
            return {
              eq: async (_col: string, id: string) => {
                enrollmentsCreated.push({ attemptUpdateId: id, ...payload });
                return { error: null };
              },
            };
          },
        };
      }

      if (table === "payment_events") {
        return {
          insert: async () => ({ error: null }),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },

    async rpc(fn: string, params: Record<string, unknown>) {
      if (fn === "publish_batch_pricing_version") {
        if (!options.migrationApplied) {
          return {
            data: null,
            error: {
              code: "PGRST202",
              message: "Could not find the function public.publish_batch_pricing_version",
            },
          };
        }
        if (
          params.p_booking_enabled === true &&
          params.p_require_booking_deadline_if_live === true &&
          !params.p_balance_due_at
        ) {
          return { data: { ok: false, code: "BOOKING_DEADLINE_REQUIRED" }, error: null };
        }
        for (const v of versions) {
          if (v.batch_id === params.p_batch_id) v.is_current = false;
        }
        const nextVersion = versions.length + 1;
        versions.push({
          id: `11111111-1111-4111-8111-11111111100${nextVersion}`,
          batch_id: params.p_batch_id,
          version_number: nextVersion,
          is_current: true,
          regular_fee_poisha: Number(params.p_regular_fee_poisha),
          early_bird_fee_poisha:
            params.p_early_bird_fee_poisha !== null ? Number(params.p_early_bird_fee_poisha) : null,
          early_bird_starts_at: params.p_early_bird_starts_at,
          early_bird_ends_at: params.p_early_bird_ends_at,
          booking_enabled: params.p_booking_enabled,
          booking_amount_poisha:
            params.p_booking_amount_poisha !== null ? Number(params.p_booking_amount_poisha) : null,
          balance_due_at: params.p_balance_due_at,
          full_payment_enabled: params.p_full_payment_enabled,
          installments_enabled: params.p_installments_enabled,
          early_bird_installment_poisha: params.p_early_bird_installment_poisha,
          regular_installment_poisha: params.p_regular_installment_poisha,
          installment_due_at: params.p_installment_due_at,
          change_reason: params.p_reason,
          created_at: new Date().toISOString(),
        });
        return { data: { ok: true, version_number: nextVersion }, error: null };
      }

      if (fn === "start_public_enrollment_v2") {
        if (!options.migrationApplied) {
          return {
            data: null,
            error: {
              code: "PGRST202",
              message: "Could not find the function public.start_public_enrollment_v2",
            },
          };
        }
        const active = versions.find((v) => v.batch_id === MTO_UUID && v.is_current === true);
        if (!active) return { data: null, error: { code: "PGRST202", message: "Missing RPC" } };

        const option = String(params.p_payment_option);
        if (option === "installment" && active.installments_enabled !== true) {
          return { data: { ok: false, code: "INSTALLMENTS_DISABLED" }, error: null };
        }
        if (
          option === "booking" &&
          params.p_require_live_booking_deadline === true &&
          !active.balance_due_at
        ) {
          return { data: { ok: false, code: "BOOKING_DEADLINE_REQUIRED" }, error: null };
        }

        const expectedTotal = Number(params.p_expected_total_fee_poisha);
        const expectedToday = Number(params.p_expected_payable_today_poisha);
        const agreedTotal = Number(active.early_bird_fee_poisha ?? active.regular_fee_poisha);
        const authorToday =
          option === "booking" ? Number(active.booking_amount_poisha) : agreedTotal;

        if (expectedTotal !== agreedTotal || expectedToday !== authorToday) {
          return { data: { ok: false, code: "FEE_CHANGED" }, error: null };
        }

        const enrollmentId = `22222222-2222-4222-8222-00000000000${enrollmentsCreated.length + 1}`;
        enrollmentsCreated.push({ id: enrollmentId, option, agreedTotal, authorToday });
        return {
          data: {
            ok: true,
            enrollment_id: enrollmentId,
            attempt_id: `33333333-3333-4333-8333-00000000000${enrollmentsCreated.length}`,
            public_ref: params.p_public_ref,
            tran_id: `TRAN-${enrollmentsCreated.length}`,
            amount_poisha: authorToday,
            agreed_total_fee_poisha: agreedTotal,
            outstanding_poisha: agreedTotal,
            balance_due_at: option === "booking" ? active.balance_due_at : null,
            payment_option: option,
            hold_expires_at: "2026-12-31T10:30:00Z",
            is_free: false,
            resumed: false,
          },
          error: null,
        };
      }

      if (fn === "start_checked_public_enrollment") {
        const payload = {
          ok: true,
          is_free: false,
          enrollment_id: "22222222-2222-4222-8222-999999999001",
          attempt_id: "33333333-3333-4333-8333-999999999001",
          public_ref: params.p_public_ref,
          tran_id: "TRAN-LEGACY-FULL-1",
          amount_poisha: params.p_expected_payable_poisha,
          hold_expires_at: "2026-12-31T10:30:00Z",
          status: "pending",
        };
        return { data: payload, error: null };
      }

      if (fn === "attach_payment_attempt_gateway" || fn === "record_payment_event") {
        return { data: { ok: true }, error: null };
      }

      throw new Error(`Unexpected RPC: ${fn}`);
    },
  };

  return { db: db as unknown as SupabaseClient, versions, enrollmentsCreated };
}

describe("Isolated Non-Production Booking Activation & Financial Integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireStaff).mockResolvedValue({
      userId: "33333333-3333-4333-8333-333333333333",
      role: "admin",
      accountState: "active",
      aal: "aal2",
      email: "admin@example.invalid",
      fullName: "Admissions Admin",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports migration pending accurately when batch_pricing_versions is missing on DB", async () => {
    const { db } = createIsolatedNonProdDb({ migrationApplied: false });
    vi.mocked(createSupabaseAdminClient).mockReturnValue(db);

    const workspace = await loadBatchPricingWorkspace(MTO_UUID, db);
    expect(workspace?.migrationReady).toBe(false);
    expect(workspace?.current.regularFeePoisha).toBe(
      MTO_BATCH_1_CANONICAL_CONFIG.regularFeePoisha.toString()
    );
    expect(workspace?.current.bookingEnabled).toBe(true);
    expect(workspace?.current.balanceDueAt).toBeNull();

    const form = new FormData();
    form.set("regularFeeBdt", "12500");
    form.set("earlyBirdFeeBdt", "7500");
    form.set("earlyBirdEndsAt", "2027-01-05T23:59");
    form.set("bookingEnabled", "on");
    form.set("bookingAmountBdt", "1000");
    form.set("balanceDueAt", "2027-01-20T23:59");
    form.set("fullPaymentEnabled", "on");
    form.set("isAcceptingApplications", "true");
    form.set("changeReason", "Set test balance deadline");

    const res = await saveBatchPricing({ batchId: MTO_UUID }, {}, form);
    expect(res.message).toContain("20261231100000_payment_redesign_obligations_and_pricing");

    // Existing full-payment functionality remains operational BEFORE migration M34 is applied
    const legacyGatewayMock = {
      initiateCheckout: vi.fn(async (input: { amountPoisha: bigint; payerReference: string }) => ({
        paymentId: `PAY-${input.payerReference}`,
        redirectUrl: `https://sandbox.bkash.example/pay/${input.payerReference}?amt=${input.amountPoisha.toString()}`,
        rawRedacted: { statusCode: "0000" },
      })),
      executePayment: vi.fn(),
      queryPaymentStatus: vi.fn(),
      searchTransaction: vi.fn(),
    };
    const fullBeforeMigration = await startEnrollmentCheckout(
      {
        courseId: "mto-readiness",
        batchId: MTO_SLUG,
        fullName: "Legacy Full Payment Student",
        email: "legacy-full@example.invalid",
        whatsapp: "01711000099",
        answers: {},
      },
      {
        origin: "https://www.lnabd.org",
        programQuestionsSnapshot: [],
        paymentOption: "full_payment",
        expectedPayablePoisha: 750000,
        expectedTotalFeePoisha: 750000,
        adminOverride: db,
        gatewayOverride: legacyGatewayMock as never,
        checkoutModeOverride: "live",
      }
    );
    expect(fullBeforeMigration.checkoutUrl).toContain("amt=750000");
    expect(fullBeforeMigration.payableTodayPoisha).toBe(750000);

    await expect(
      startEnrollmentCheckout(
        {
          courseId: "mto-readiness",
          batchId: MTO_SLUG,
          fullName: "Booking Before Migration",
          email: "booking-legacy@example.invalid",
          whatsapp: "01711000098",
          answers: {},
        },
        {
          origin: "https://www.lnabd.org",
          programQuestionsSnapshot: [],
          paymentOption: "booking",
          expectedPayablePoisha: 100000,
          expectedTotalFeePoisha: 750000,
          adminOverride: db,
          gatewayOverride: legacyGatewayMock as never,
          checkoutModeOverride: "live",
        }
      )
    ).rejects.toMatchObject({ code: "PAYMENT_UPGRADE_REQUIRED", statusCode: 503 });
  });

  it("keeps live booking blocked when balance_due_at is null, enables both BDT 1,000 booking & BDT 7,500 full after Admin sets balance_due_at, and accepts authorized server checkouts", async () => {
    const { db, versions, enrollmentsCreated } = createIsolatedNonProdDb({
      migrationApplied: true,
    });
    vi.mocked(createSupabaseAdminClient).mockReturnValue(db);

    const gatewayMock = {
      initiateCheckout: vi.fn(async (input: { amountPoisha: bigint; payerReference: string }) => ({
        paymentId: `PAY-${input.payerReference}`,
        redirectUrl: `https://sandbox.bkash.example/pay/${input.payerReference}?amt=${input.amountPoisha.toString()}`,
        rawRedacted: { statusCode: "0000" },
      })),
      executePayment: vi.fn(),
      queryPaymentStatus: vi.fn(),
      searchTransaction: vi.fn(),
    };

    const earlyBirdNow = Date.parse("2026-12-31T15:00:00+06:00");

    // 1. Before deadline set: loadBatchPricingConfigsMap resolves slug -> UUID -> v1 (balance_due_at = null)
    const beforeMap = await loadBatchPricingConfigsMap([PUBLIC_MTO_BATCH], db);
    const beforeResolved = resolveBatchPricing(beforeMap[MTO_SLUG], earlyBirdNow, {
      checkoutMode: "live",
    });
    expect(beforeResolved.options.find((o) => o.option === "booking")?.liveCheckoutAllowed).toBe(
      false
    );
    expect(
      beforeResolved.options.find((o) => o.option === "full_payment")?.liveCheckoutAllowed
    ).toBe(true);

    // Server safeguard rejects live booking while balance_due_at is null
    await expect(
      startEnrollmentCheckout(
        {
          courseId: "mto-readiness",
          batchId: MTO_SLUG,
          fullName: "Blocked Booking Applicant",
          email: "blocked@example.invalid",
          whatsapp: "01711000001",
          answers: {},
        },
        {
          origin: "https://www.lnabd.org",
          programQuestionsSnapshot: [],
          paymentOption: "booking",
          expectedPayablePoisha: 100000,
          expectedTotalFeePoisha: 750000,
          adminOverride: db,
          gatewayOverride: gatewayMock as never,
          checkoutModeOverride: "live",
        }
      )
    ).rejects.toMatchObject({ code: "BOOKING_DEADLINE_REQUIRED", statusCode: 409 });

    // 2. Authorized Admin publishes a valid non-production remaining balance deadline via Admin Batch Pricing action
    const adminForm = new FormData();
    adminForm.set("regularFeeBdt", "12500");
    adminForm.set("earlyBirdFeeBdt", "7500");
    adminForm.set("earlyBirdEndsAt", "2027-01-05T23:59");
    adminForm.set("bookingEnabled", "on");
    adminForm.set("bookingAmountBdt", "1000");
    adminForm.set("balanceDueAt", "2027-01-20T23:59");
    adminForm.set("fullPaymentEnabled", "on");
    adminForm.set("isAcceptingApplications", "true");
    adminForm.set("changeReason", "Set verified test balance deadline");

    await expect(saveBatchPricing({ batchId: MTO_UUID }, {}, adminForm)).rejects.toThrow(
      `REDIRECT:/admin/catalog/batches/${MTO_UUID}/edit?pricingSaved=1#batch-pricing`
    );
    expect(versions).toHaveLength(2);
    expect(versions[1].is_current).toBe(true);
    expect(versions[1].balance_due_at).toBe("2027-01-20T23:59:59+06:00");
    expect(versions[1].installments_enabled).toBe(false);

    // 3. Public catalog pricing loader now resolves the published v2 configuration via batch slug
    const afterMap = await loadBatchPricingConfigsMap([PUBLIC_MTO_BATCH], db);
    const afterResolved = resolveBatchPricing(afterMap[MTO_SLUG], earlyBirdNow, {
      checkoutMode: "live",
    });
    expect(afterResolved.isEarlyBirdActive).toBe(true);
    expect(afterResolved.regularFeePoisha).toBe(1250000n);
    expect(afterResolved.effectiveTotalFeePoisha).toBe(750000n);
    expect(afterResolved.installmentsEnabled).toBe(false);
    expect(afterResolved.options.map((o) => o.option)).toEqual(["booking", "full_payment"]);

    const bookingOpt = afterResolved.options[0];
    expect(bookingOpt).toMatchObject({
      option: "booking",
      payTodayPoisha: 100000n,
      totalFeePoisha: 750000n,
      remainingBalancePoisha: 650000n,
      balanceDueAt: "2027-01-20T23:59:59+06:00",
      liveCheckoutAllowed: true,
    });
    const fullOpt = afterResolved.options[1];
    expect(fullOpt).toMatchObject({
      option: "full_payment",
      payTodayPoisha: 750000n,
      totalFeePoisha: 750000n,
      remainingBalancePoisha: 0n,
      liveCheckoutAllowed: true,
    });

    // 4. Server accepts BOTH authorized booking (BDT 1,000) and full payment (BDT 7,500) checkouts
    const bookingCheckout = await startEnrollmentCheckout(
      {
        courseId: "mto-readiness",
        batchId: MTO_SLUG,
        fullName: "Booking Student",
        email: "book@example.invalid",
        whatsapp: "01711000002",
        answers: {},
      },
      {
        origin: "https://www.lnabd.org",
        programQuestionsSnapshot: [],
        paymentOption: "booking",
        expectedPayablePoisha: 100000,
        expectedTotalFeePoisha: 750000,
        adminOverride: db,
        gatewayOverride: gatewayMock as never,
        checkoutModeOverride: "live",
      }
    );
    expect(bookingCheckout.checkoutUrl).toContain("amt=100000");
    expect(bookingCheckout.payableTodayPoisha).toBe(100000);
    expect(bookingCheckout.agreedTotalFeePoisha).toBe(750000);

    const fullCheckout = await startEnrollmentCheckout(
      {
        courseId: "mto-readiness",
        batchId: MTO_SLUG,
        fullName: "Full Payment Student",
        email: "full@example.invalid",
        whatsapp: "01711000003",
        answers: {},
      },
      {
        origin: "https://www.lnabd.org",
        programQuestionsSnapshot: [],
        paymentOption: "full_payment",
        expectedPayablePoisha: 750000,
        expectedTotalFeePoisha: 750000,
        adminOverride: db,
        gatewayOverride: gatewayMock as never,
        checkoutModeOverride: "live",
      }
    );
    expect(fullCheckout.checkoutUrl).toContain("amt=750000");
    expect(fullCheckout.payableTodayPoisha).toBe(750000);
    expect(fullCheckout.agreedTotalFeePoisha).toBe(750000);
    expect(enrollmentsCreated.length).toBeGreaterThanOrEqual(2);
    expect(gatewayMock.initiateCheckout).toHaveBeenCalledTimes(2);

    // 5. Disabled installments and tampered amounts are still rejected on server
    await expect(
      startEnrollmentCheckout(
        {
          courseId: "mto-readiness",
          batchId: MTO_SLUG,
          fullName: "Tamper Installment",
          email: "inst@example.invalid",
          whatsapp: "01711000004",
          answers: {},
        },
        {
          origin: "https://www.lnabd.org",
          programQuestionsSnapshot: [],
          paymentOption: "installment",
          expectedPayablePoisha: 350000,
          expectedTotalFeePoisha: 750000,
          adminOverride: db,
          gatewayOverride: gatewayMock as never,
          checkoutModeOverride: "live",
        }
      )
    ).rejects.toMatchObject({ code: "INSTALLMENTS_DISABLED", statusCode: 403 });
  });
});
