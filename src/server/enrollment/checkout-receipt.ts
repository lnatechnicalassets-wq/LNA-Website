import "server-only";
import { z } from "zod";
import { signHmacToken, verifyHmacToken } from "@/server/security/hmac";
import { createSupabaseAdminClient } from "@/server/supabase/clients";
import { receiptSchema } from "@/lib/payment-receipt";
import { verifyEnrollmentOutcomeToken } from "./service";

export const checkoutReceiptLifetime = 60 * 60;
export const checkoutReceiptRefSchema = z.string().regex(/^LNA-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
export const checkoutReceiptCookieName = (ref: string) => `lna_checkout_receipt_${ref}`;
const versionSchema = z.string().regex(/^\d+$/);
const grantSchema = z.object({
  purpose: z.literal("checkout_receipt"),
  ref: checkoutReceiptRefSchema,
  enrollmentId: z.string().uuid(),
  version: versionSchema,
  exp: z.number().int().positive(),
});

/** Only call after a newly created hosted checkout, never from a public callback or retry. */
export async function issueCheckoutReceiptGrant(ref: string, outcomeToken: string, email: string) {
  if (!checkoutReceiptRefSchema.safeParse(ref).success || !email) return null;
  const outcome = verifyEnrollmentOutcomeToken(outcomeToken, ref);
  if (!outcome || outcome.paymentAttemptId || outcome.publicRef !== ref) return null;
  const result = await createSupabaseAdminClient().rpc("email_contact_snapshot", {
    p_id: outcome.enrollmentId,
  });
  const contact = z.object({ id: z.string().uuid(), version: versionSchema, email: z.string().email(), student_id: z.null() }).safeParse(result.data);
  if (result.error || !contact.success || contact.data.id !== outcome.enrollmentId || contact.data.email !== email.trim().toLowerCase()) return null;
  return signHmacToken({ purpose: "checkout_receipt", ref, enrollmentId: contact.data.id, version: contact.data.version }, checkoutReceiptLifetime);
}

/** The browser grant alone is useless until the database records verified payment. */
export async function getAuthorizedCheckoutReceipt(ref: string, token?: string) {
  if (!token || !checkoutReceiptRefSchema.safeParse(ref).success) return null;
  const grant = grantSchema.safeParse(verifyHmacToken(token));
  if (!grant.success || grant.data.ref !== ref || grant.data.exp <= Math.floor(Date.now() / 1000)) return null;
  const { data, error } = await createSupabaseAdminClient().rpc("read_checkout_payment_receipt", {
    p_enrollment_id: grant.data.enrollmentId,
    p_version: grant.data.version,
  });
  if (error) throw new Error("RECEIPT_UNAVAILABLE");
  if (data === null) return null;
  const receipt = receiptSchema.parse(data);
  return receipt.public_ref === ref && !receipt.is_test ? receipt : null;
}
