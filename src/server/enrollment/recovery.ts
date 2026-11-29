import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { getEmailDispatchPolicy } from "@/server/email/policy";
import { sealEmailPayload } from "@/server/email/transport-security.mjs";
import { receiptAccessScopeSchema, createReceiptAccessToken } from "@/server/email/live-receipt";
import { recoveryResultSchema } from "@/lib/enrollment/recovery";
import { parseCurrentServerEnv } from "@/server/env";
import { hmacDigestForKey } from "@/server/security/hmac";
import { createSupabaseAdminClient } from "@/server/supabase/clients";

export function hashRecoveryToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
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
    p_id: id, p_email: email, p_email_key: hmacDigestForKey(`application-recovery:${email}`),
    p_reference: reference || null, p_token_hash: hashRecoveryToken(token),
    p_private_payload: sealEmailPayload({ token }, policy.encryptionKey, `recovery:${id}`),
    p_limit: policy.recoveryDaily,
  });
  // The scheduled worker honors confirmation priority. Public acknowledgement stays generic.
}

export async function redeemApplicationRecovery(token: string) {
  const { data, error } = await createSupabaseAdminClient().rpc("redeem_application_recovery_with_receipts", {
    p_token_hash: hashRecoveryToken(token),
  });
  if (error) throw new Error("Application recovery unavailable");
  if (data === null) return null;
  const applications = recoveryResultSchema.parse(data).applications;
  const scopes = z.object({ receipt_scopes: z.array(z.object({ reference: z.string(), scope: receiptAccessScopeSchema })).default([]) }).parse(data).receipt_scopes;
  return applications.map((application) => {
    const grant = scopes.find((item) => item.reference === application.reference);
    return grant ? { ...application, receiptToken: createReceiptAccessToken(grant.scope) } : application;
  });
}
