import { describe, expect, it, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import { createBalancePaymentToken, createPendingVerifyToken } from "./recovery";
import {
  processBkashCallback,
  retryEnrollmentCheckout,
  signEnrollmentOutcomeToken,
  startBalanceSettlementCheckout,
  startEnrollmentCheckout,
  verifyPendingRecoveredAttempt,
} from "./service";

beforeEach(() => {
  process.env.APP_SECRET = "test-secret-key-at-least-32-chars-long!!";
});

function createMockAdmin(handlers: {
  rpc?: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  attemptRow?: Record<string, unknown> | null;
  enrollmentRow?: Record<string, unknown> | null;
}) {
  const updates: Array<{ table: string; payload: unknown }> = [];
  const inserts: Array<{ table: string; payload: unknown }> = [];

  const admin = {
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      if (handlers.rpc) return handlers.rpc(fn, args);
      return { data: null, error: null };
    }),
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              table === "payment_attempts"
                ? (handlers.attemptRow ?? null)
                : (handlers.enrollmentRow ?? null),
            error: null,
          }),
          in: () => ({
            order: () => ({
              limit: () => ({
                maybeSingle: async () => ({
                  data: handlers.attemptRow ?? null,
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
      update: (payload: unknown) => ({
        eq: () =>
          Object.assign(Promise.resolve({ error: null }), {
            select: () => ({
              maybeSingle: async () => ({
                data: handlers.attemptRow ?? { id: "att-1" },
                error: null,
              }),
            }),
            in: () => ({
              is: async () => ({ error: null }),
            }),
          }),
        ...(() => {
          updates.push({ table, payload });
          return {};
        })(),
      }),
      insert: async (payload: unknown) => {
        inserts.push({ table, payload });
        return { error: null };
      },
    })),
  } as unknown as SupabaseClient;

  return { admin, updates, inserts };
}

describe("Booking, Balance Settlement & Offer Cutoff Backend", () => {
  it("initiates Early-Bird Booking checkout (BDT 1,000 today on BDT 7,500 agreement) via v2 RPC", async () => {
    const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const { admin } = createMockAdmin({
      rpc: async (fn, args) => {
        rpcCalls.push({ fn, args });
        return {
          data: {
            ok: true,
            is_free: false,
            enrollment_id: "11111111-1111-4111-8111-111111111111",
            public_ref: String(args.p_public_ref),
            attempt_id: "22222222-2222-4222-8222-222222222222",
            tran_id: "LNA-BOOK-0001-01-abc123",
            amount_poisha: 100000,
            agreed_total_fee_poisha: 750000,
            outstanding_poisha: 750000,
            hold_expires_at: "2027-01-01T12:30:00Z",
          },
          error: null,
        };
      },
    });

    const gateway = {
      initiateCheckout: vi.fn(async () => ({
        paymentId: "PAY-BOOK-1",
        redirectUrl: "https://bkash.test/checkout/PAY-BOOK-1",
        rawRedacted: {},
      })),
      executePayment: vi.fn(),
      queryPaymentStatus: vi.fn(),
      searchTransaction: vi.fn(),
    };

    const res = await startEnrollmentCheckout(
      {
        courseId: "mto-readiness",
        batchId: "mto-batch-1",
        fullName: "Nadia Karim",
        email: "nadia@example.com",
        whatsapp: "01712345678",
        answers: {},
      },
      {
        origin: "https://lnabd.org",
        programQuestionsSnapshot: [],
        paymentOption: "booking",
        expectedTotalFeePoisha: 750000,
        expectedPayablePoisha: 100000,
        adminOverride: admin,
        gatewayOverride: gateway,
        checkoutModeOverride: "live",
      }
    );

    expect(rpcCalls[0]?.fn).toBe("start_public_enrollment_v2");
    expect(rpcCalls[0]?.args.p_payment_option).toBe("booking");
    expect(rpcCalls[0]?.args.p_expected_total_fee_poisha).toBe(750000);
    expect(rpcCalls[0]?.args.p_expected_payable_today_poisha).toBe(100000);
    expect(gateway.initiateCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ amountPoisha: 100000n })
    );
    expect(res.paymentOption).toBe("booking");
    expect(res.agreedTotalFeePoisha).toBe(750000);
    expect(res.payableTodayPoisha).toBe(100000);
  });

  it("rejects disabled installments and incomplete booking deadlines cleanly", async () => {
    const { admin: instAdmin } = createMockAdmin({
      rpc: async () => ({ data: { ok: false, code: "INSTALLMENTS_DISABLED" }, error: null }),
    });
    await expect(
      startEnrollmentCheckout(
        {
          courseId: "mto-readiness",
          batchId: "mto-batch-1",
          fullName: "Test User",
          email: "test@example.com",
          whatsapp: "01712345678",
          answers: {},
        },
        {
          origin: "https://lnabd.org",
          programQuestionsSnapshot: [],
          paymentOption: "installment",
          expectedTotalFeePoisha: 750000,
          expectedPayablePoisha: 350000,
          adminOverride: instAdmin,
          checkoutModeOverride: "live",
        }
      )
    ).rejects.toMatchObject({ code: "INSTALLMENTS_DISABLED", statusCode: 403 });

    const { admin: dlAdmin } = createMockAdmin({
      rpc: async () => ({ data: { ok: false, code: "BOOKING_DEADLINE_REQUIRED" }, error: null }),
    });
    await expect(
      startEnrollmentCheckout(
        {
          courseId: "mto-readiness",
          batchId: "mto-batch-1",
          fullName: "Test User",
          email: "test@example.com",
          whatsapp: "01712345678",
          answers: {},
        },
        {
          origin: "https://lnabd.org",
          programQuestionsSnapshot: [],
          paymentOption: "booking",
          expectedTotalFeePoisha: 750000,
          expectedPayablePoisha: 100000,
          adminOverride: dlAdmin,
          checkoutModeOverride: "live",
        }
      )
    ).rejects.toMatchObject({ code: "BOOKING_DEADLINE_REQUIRED", statusCode: 409 });
  });

  it("surfaces QUOTE_EXPIRED with updated regularFeePoisha when unpaid retry crosses cutoff", async () => {
    const enrollmentId = "11111111-1111-4111-8111-111111111111";
    const token = signEnrollmentOutcomeToken("LNA-ABCD-EFGH", enrollmentId);
    const { admin } = createMockAdmin({
      rpc: async (fn) => {
        if (fn === "retry_enrollment_payment_v2") {
          return {
            data: { ok: false, code: "QUOTE_EXPIRED", regular_fee_poisha: 1250000 },
            error: null,
          };
        }
        return { data: null, error: null };
      },
    });

    let caught: AppError | null = null;
    try {
      await retryEnrollmentCheckout(
        { applicationReference: "LNA-ABCD-EFGH", outcomeToken: token },
        {
          origin: "https://lnabd.org",
          useV2QuoteCheck: true,
          adminOverride: admin,
          checkoutModeOverride: "live",
        }
      );
    } catch (e) {
      caught = e as AppError;
    }
    expect(caught?.code).toBe("QUOTE_EXPIRED");
    expect(caught?.statusCode).toBe(409);
    expect(caught?.details).toEqual({ regularFeePoisha: 1250000 });
  });

  it("starts authorized balance settlement via HMAC token and blocks tampered contact versions", async () => {
    const token = createBalancePaymentToken({
      reference: "LNA-ABCD-EFGH",
      enrollmentId: "11111111-1111-4111-8111-111111111111",
      agreementId: "33333333-3333-4333-8333-333333333333",
      outstandingPoisha: "650000",
      version: "2",
      studentId: "44444444-4444-4444-8444-444444444444",
      studentVersion: "5",
    });

    const { admin: mismatchAdmin } = createMockAdmin({
      rpc: async (fn) => {
        if (fn === "email_contact_snapshot") {
          return {
            data: {
              id: "11111111-1111-4111-8111-111111111111",
              version: "3",
              student_id: "44444444-4444-4444-8444-444444444444",
              student_version: "5",
            },
            error: null,
          };
        }
        return { data: null, error: null };
      },
    });
    await expect(
      startBalanceSettlementCheckout(
        { balancePaymentToken: token, expectedOutstandingPoisha: 650000 },
        { origin: "https://lnabd.org", adminOverride: mismatchAdmin, checkoutModeOverride: "live" }
      )
    ).rejects.toMatchObject({ code: "INVALID_OWNERSHIP_TOKEN", statusCode: 403 });

    const { admin } = createMockAdmin({
      rpc: async (fn) => {
        if (fn === "email_contact_snapshot") {
          return {
            data: {
              id: "11111111-1111-4111-8111-111111111111",
              version: "2",
              student_id: "44444444-4444-4444-8444-444444444444",
              student_version: "5",
            },
            error: null,
          };
        }
        if (fn === "start_balance_settlement_attempt") {
          return {
            data: {
              ok: true,
              enrollment_id: "11111111-1111-4111-8111-111111111111",
              attempt_id: "55555555-5555-4555-8555-555555555555",
              tran_id: "LNA-ABCD-EFGH-B02-12345",
              amount_poisha: 650000,
            },
            error: null,
          };
        }
        return { data: null, error: null };
      },
    });
    const gateway = {
      initiateCheckout: vi.fn(async () => ({
        paymentId: "PAY-BAL-6500",
        redirectUrl: "https://bkash.test/checkout/PAY-BAL-6500",
        rawRedacted: {},
      })),
      executePayment: vi.fn(),
      queryPaymentStatus: vi.fn(),
      searchTransaction: vi.fn(),
    };

    const res = await startBalanceSettlementCheckout(
      { balancePaymentToken: token, expectedOutstandingPoisha: 650000 },
      {
        origin: "https://lnabd.org",
        adminOverride: admin,
        gatewayOverride: gateway,
        checkoutModeOverride: "live",
      }
    );
    expect(res.amountPoisha).toBe(650000);
    expect(res.checkoutUrl).toBe("https://bkash.test/checkout/PAY-BAL-6500");
  });

  it("executes balance_settlement bKash callbacks even though enrollment status is already confirmed", async () => {
    const confirmCalls: string[] = [];
    const { admin } = createMockAdmin({
      attemptRow: {
        id: "55555555-5555-4555-8555-555555555555",
        enrollment_id: "11111111-1111-4111-8111-111111111111",
        tran_id: "LNA-ABCD-EFGH-B02-12345",
        payment_id: "PAY-BAL-6500",
        amount_poisha: 650000,
        currency: "BDT",
        status: "pending",
        attempt_kind: "balance_settlement",
        bkash_callback_signature_hash: null,
        bkash_sandbox_v2: false,
      },
      enrollmentRow: {
        id: "11111111-1111-4111-8111-111111111111",
        public_ref: "LNA-ABCD-EFGH",
        status: "confirmed",
      },
      rpc: async (fn) => {
        confirmCalls.push(fn);
        if (fn === "confirm_payment") {
          return {
            data: { status: "validated", already_validated: false, outbox_id: null },
            error: null,
          };
        }
        return { data: null, error: null };
      },
    });

    const gateway = {
      initiateCheckout: vi.fn(),
      executePayment: vi.fn(async () => ({
        outcome: "completed" as const,
        paymentId: "PAY-BAL-6500",
        trxId: "TRX-BAL-6500",
        amountPoisha: 650000n,
        currency: "BDT",
        transactionStatus: "Completed",
        merchantInvoiceNumber: "LNA-ABCD-EFGH-B02-12345",
        statusCode: "0000",
        statusMessage: "Successful",
        verificationStatus: "verified" as const,
        rawRedacted: {},
      })),
      queryPaymentStatus: vi.fn(),
      searchTransaction: vi.fn(),
    };

    const res = await processBkashCallback(
      { paymentID: "PAY-BAL-6500", status: "success" },
      { origin: "https://lnabd.org", adminOverride: admin, gatewayOverride: gateway }
    );
    expect(res.outcome).toBe("confirmed");
    expect(gateway.executePayment).toHaveBeenCalledTimes(1);
    expect(confirmCalls).toContain("confirm_payment");
  });

  it("verifies pending recovered attempts on demand without forcing duplicate payment", async () => {
    const verifyToken = createPendingVerifyToken({
      reference: "LNA-ABCD-EFGH",
      enrollmentId: "11111111-1111-4111-8111-111111111111",
      version: "1",
    });
    const { admin } = createMockAdmin({
      attemptRow: {
        id: "66666666-6666-4666-8666-666666666666",
        enrollment_id: "11111111-1111-4111-8111-111111111111",
        tran_id: "LNA-ABCD-EFGH-01-99999",
        payment_id: "PAY-REC-1",
        amount_poisha: 100000,
        currency: "BDT",
        status: "pending",
      },
      rpc: async (fn) => {
        if (fn === "confirm_payment") {
          return {
            data: { status: "validated", already_validated: false, outbox_id: null },
            error: null,
          };
        }
        return { data: null, error: null };
      },
    });
    const gateway = {
      initiateCheckout: vi.fn(),
      executePayment: vi.fn(),
      queryPaymentStatus: vi.fn(async () => ({
        outcome: "completed" as const,
        paymentId: "PAY-REC-1",
        trxId: "TRX-REC-1",
        amountPoisha: 100000n,
        currency: "BDT",
        transactionStatus: "Completed",
        merchantInvoiceNumber: "LNA-ABCD-EFGH-01-99999",
        statusCode: "0000",
        statusMessage: "Successful",
        verificationStatus: "verified" as const,
        rawRedacted: {},
      })),
      searchTransaction: vi.fn(),
    };
    const res = await verifyPendingRecoveredAttempt(
      { pendingVerifyToken: verifyToken },
      {
        origin: "https://lnabd.org",
        adminOverride: admin,
        gatewayOverride: gateway,
        checkoutModeOverride: "live",
      }
    );
    expect(res.outcome).toBe("confirmed");
  });
});
