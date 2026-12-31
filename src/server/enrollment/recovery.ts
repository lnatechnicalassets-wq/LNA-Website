import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { getEmailDispatchPolicy } from "@/server/email/policy";
import { sealEmailPayload } from "@/server/email/transport-security.mjs";
import {
  receiptAccessScopeSchema,
  createReceiptAccessToken,
  collectionReceiptScopeSchema,
  createCollectionReceiptAccessToken,
} from "@/server/email/live-receipt";
import { recoveryResultSchema } from "@/lib/enrollment/recovery";
import { parseCurrentServerEnv } from "@/server/env";
import { hmacDigestForKey, signHmacToken, verifyHmacToken } from "@/server/security/hmac";
import { createSupabaseAdminClient } from "@/server/supabase/clients";

export function hashRecoveryToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const balancePaymentTokenSchema = z.object({
  purpose: z.literal("balance_settlement"),
  reference: z.string(),
  enrollmentId: z.string().uuid(),
  agreementId: z.string().uuid(),
  outstandingPoisha: z.string().regex(/^[1-9]\d*$/),
  version: z.string().regex(/^\d+$/),
  studentId: z.string().uuid().nullable(),
  studentVersion: z.string().regex(/^\d+$/).nullable(),
  exp: z.number().int().positive(),
});
export type BalancePaymentTokenPayload = z.infer<typeof balancePaymentTokenSchema>;

export const pendingVerifyTokenSchema = z.object({
  purpose: z.literal("verify_pending_attempt"),
  reference: z.string(),
  enrollmentId: z.string().uuid(),
  version: z.string().regex(/^\d+$/),
  exp: z.number().int().positive(),
});
export type PendingVerifyTokenPayload = z.infer<typeof pendingVerifyTokenSchema>;

export function createBalancePaymentToken(
  input: Omit<BalancePaymentTokenPayload, "purpose" | "exp">
): string {
  return signHmacToken({ ...input, purpose: "balance_settlement" }, 20 * 60);
}

export function verifyBalancePaymentToken(token: string): BalancePaymentTokenPayload | null {
  const verified = verifyHmacToken<Record<string, unknown>>(token);
  const parsed = balancePaymentTokenSchema.safeParse(verified);
  if (!parsed.success || parsed.data.exp <= Math.floor(Date.now() / 1000)) return null;
  return parsed.data;
}

export function createPendingVerifyToken(
  input: Omit<PendingVerifyTokenPayload, "purpose" | "exp">
): string {
  return signHmacToken({ ...input, purpose: "verify_pending_attempt" }, 20 * 60);
}

export function verifyPendingVerifyToken(token: string): PendingVerifyTokenPayload | null {
  const verified = verifyHmacToken<Record<string, unknown>>(token);
  const parsed = pendingVerifyTokenSchema.safeParse(verified);
  if (!parsed.success || parsed.data.exp <= Math.floor(Date.now() / 1000)) return null;
  return parsed.data;
}

export async function sendApplicationRecovery(email: string, reference: string): Promise<void> {
  const env = parseCurrentServerEnv();
  // Never expose raw recovery tokens through logs or simulated production delivery.
  if (env.EMAIL_DISPATCH_MODE !== "live") return;
  const origin = new URL(env.APP_URL);
  if (env.NODE_ENV === "production" && origin.protocol !== "https:") return;
  const policy = getEmailDispatchPolicy(env);
  if (!policy.ready || policy.recoveryDaily < 1) return;
  const id = randomUUID();
  const token = randomBytes(32).toString("hex");
  const admin = createSupabaseAdminClient();
  await admin.rpc("queue_application_recovery", {
    p_id: id,
    p_email: email,
    p_email_key: hmacDigestForKey(`application-recovery:${email}`),
    p_reference: reference || null,
    p_token_hash: hashRecoveryToken(token),
    p_private_payload: sealEmailPayload({ token }, policy.encryptionKey, `recovery:${id}`),
    p_limit: policy.recoveryDaily,
  });
  // The scheduled worker honors confirmation priority. Public acknowledgement stays generic.
}

const rawCollectionScopeRow = z.object({
  reference: z.string(),
  collection_id: z.string().uuid(),
  receipt_number: z.string(),
  collection_kind: z.string(),
  collected_poisha: z.string(),
  collected_at: z.string(),
  scope: collectionReceiptScopeSchema,
});

const rawFinancialObligationRow = z.object({
  reference: z.string(),
  enrollment_id: z.string().uuid(),
  agreement_id: z.string().uuid(),
  version: z.string().regex(/^\d+$/),
  student_id: z.string().uuid().nullable(),
  student_version: z.string().regex(/^\d+$/).nullable(),
  payment_option: z.string(),
  pricing_tier: z.string(),
  financial_status: z.string(),
  agreed_total_fee_poisha: z.string(),
  verified_paid_poisha: z.string(),
  adjusted_poisha: z.string(),
  outstanding_poisha: z.string(),
  agreed_balance_due_at: z.string().nullable(),
  can_pay_balance: z.boolean(),
  has_unresolved_attempt: z.boolean(),
});

export async function redeemApplicationRecovery(token: string) {
  const { data, error } = await createSupabaseAdminClient().rpc(
    "redeem_application_recovery_with_receipts",
    {
      p_token_hash: hashRecoveryToken(token),
    }
  );
  if (error) throw new Error("Application recovery unavailable");
  if (data === null) return null;
  const applications = recoveryResultSchema.parse(data).applications;
  const meta = z
    .object({
      receipt_scopes: z
        .array(z.object({ reference: z.string(), scope: receiptAccessScopeSchema }))
        .default([]),
      collection_receipt_scopes: z.array(rawCollectionScopeRow).default([]),
      financial_obligations: z.array(rawFinancialObligationRow).default([]),
    })
    .parse(data);

  return applications.map((application) => {
    const grant = meta.receipt_scopes.find((item) => item.reference === application.reference);
    const collGrants = meta.collection_receipt_scopes.filter(
      (item) => item.reference === application.reference
    );
    const fin = meta.financial_obligations.find((item) => item.reference === application.reference);

    return {
      ...application,
      ...(grant ? { receiptToken: createReceiptAccessToken(grant.scope) } : {}),
      ...(collGrants.length > 0
        ? {
            collectionReceipts: collGrants.map((c) => ({
              collectionId: c.collection_id,
              receiptNumber: c.receipt_number,
              collectionKind: c.collection_kind,
              collectedPoisha: c.collected_poisha,
              collectedAt: c.collected_at,
              receiptToken: createCollectionReceiptAccessToken(c.scope),
            })),
          }
        : {}),
      ...(fin
        ? {
            financialObligation: {
              paymentOption: fin.payment_option,
              pricingTier: fin.pricing_tier,
              financialStatus: fin.financial_status,
              agreedTotalFeePoisha: fin.agreed_total_fee_poisha,
              verifiedPaidPoisha: fin.verified_paid_poisha,
              adjustedPoisha: fin.adjusted_poisha,
              outstandingPoisha: fin.outstanding_poisha,
              agreedBalanceDueAt: fin.agreed_balance_due_at,
              canPayBalance: fin.can_pay_balance,
              hasUnresolvedAttempt: fin.has_unresolved_attempt,
              ...(fin.can_pay_balance && /^[1-9]\d*$/.test(fin.outstanding_poisha)
                ? {
                    balancePaymentToken: createBalancePaymentToken({
                      reference: fin.reference,
                      enrollmentId: fin.enrollment_id,
                      agreementId: fin.agreement_id,
                      outstandingPoisha: fin.outstanding_poisha,
                      version: fin.version,
                      studentId: fin.student_id,
                      studentVersion: fin.student_version,
                    }),
                  }
                : {}),
              ...(fin.has_unresolved_attempt
                ? {
                    pendingVerifyToken: createPendingVerifyToken({
                      reference: fin.reference,
                      enrollmentId: fin.enrollment_id,
                      version: fin.version,
                    }),
                  }
                : {}),
            },
          }
        : {}),
    };
  });
}
