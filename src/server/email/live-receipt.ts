import "server-only";
import { z } from "zod";
import { receiptSchema } from "@/lib/payment-receipt";
import { signHmacToken, verifyHmacToken } from "@/server/security/hmac";
import { createSupabaseAdminClient } from "@/server/supabase/clients";

export const receiptAccessScopeSchema = z.object({
  enrollment_id: z.string().uuid(),
  version: z.string().regex(/^\d+$/),
  student_id: z.string().uuid().nullable(),
  student_version: z.string().regex(/^\d+$/).nullable(),
});
const tokenSchema = receiptAccessScopeSchema.extend({
  purpose: z.literal("live_receipt"),
  exp: z.number().int().positive(),
});

export const collectionReceiptScopeSchema = z.object({
  enrollment_id: z.string().uuid(),
  collection_id: z.string().uuid(),
  version: z.string().regex(/^\d+$/),
  student_id: z.string().uuid().nullable(),
  student_version: z.string().regex(/^\d+$/).nullable(),
});
const collectionTokenSchema = collectionReceiptScopeSchema.extend({
  purpose: z.literal("live_collection_receipt"),
  exp: z.number().int().positive(),
});

export function createReceiptAccessToken(scope: z.infer<typeof receiptAccessScopeSchema>): string {
  return signHmacToken(
    { ...receiptAccessScopeSchema.parse(scope), purpose: "live_receipt" },
    20 * 60
  );
}

export async function getAuthorizedLiveReceipt(token: string) {
  const verified = verifyHmacToken<Record<string, unknown> & { exp: number }>(token);
  const parsed = tokenSchema.safeParse(verified);
  if (!parsed.success || parsed.data.exp <= Math.floor(Date.now() / 1000)) return null;
  const scope = parsed.data;
  const { data, error } = await createSupabaseAdminClient().rpc("read_live_payment_receipt", {
    p_enrollment_id: scope.enrollment_id,
    p_version: scope.version,
    p_student_id: scope.student_id,
    p_student_version: scope.student_version,
  });
  if (error) throw new Error("RECEIPT_UNAVAILABLE");
  if (data === null) return null;
  return receiptSchema.parse(data);
}

export function createCollectionReceiptAccessToken(
  scope: z.infer<typeof collectionReceiptScopeSchema>
): string {
  return signHmacToken(
    { ...collectionReceiptScopeSchema.parse(scope), purpose: "live_collection_receipt" },
    20 * 60
  );
}

export async function getAuthorizedCollectionReceipt(token: string) {
  const verified = verifyHmacToken<Record<string, unknown> & { exp: number }>(token);
  const parsed = collectionTokenSchema.safeParse(verified);
  if (!parsed.success || parsed.data.exp <= Math.floor(Date.now() / 1000)) return null;
  const scope = parsed.data;
  const { data, error } = await createSupabaseAdminClient().rpc("read_live_collection_receipt", {
    p_enrollment_id: scope.enrollment_id,
    p_collection_id: scope.collection_id,
    p_version: scope.version,
    p_student_id: scope.student_id,
    p_student_version: scope.student_version,
  });
  if (error) throw new Error("RECEIPT_UNAVAILABLE");
  if (data === null) return null;
  return receiptSchema.parse(data);
}
