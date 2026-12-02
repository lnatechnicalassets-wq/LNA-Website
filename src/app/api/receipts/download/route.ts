import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { checkoutReceiptCookieName, checkoutReceiptRefSchema, getAuthorizedCheckoutReceipt } from "@/server/enrollment/checkout-receipt";
import { receiptFilename, renderPaymentReceipt } from "@/server/email/receipt";
import { consumeRateLimit, extractHashedClientIp } from "@/server/ratelimit/limiter";
import { verifySameOriginRequest } from "@/server/security/origin";
import { readBoundedUtf8 } from "@/server/security/bounded-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" };
const failure = (status: number) => NextResponse.json({ ok: false }, { status, headers });
export async function POST(request: NextRequest) {
  try {
    if (!verifySameOriginRequest(request)) return failure(403);
    const rate = await consumeRateLimit("checkout_receipt_ip", extractHashedClientIp(request.headers), { maxRequests: 20, windowSeconds: 900 });
    if (!rate.allowed) return failure(429);
    const raw = await readBoundedUtf8(request, 1024);
    if (raw === null) return failure(400);
    const parsed = z.object({ ref: checkoutReceiptRefSchema }).strict().safeParse(await Promise.resolve().then(() => JSON.parse(raw)).catch(() => null));
    if (!parsed.success) return failure(400);
    const ref = parsed.data.ref;
    const grant = request.cookies.get(checkoutReceiptCookieName(ref))?.value;
    if (!grant) return failure(404);
    const receipt = await getAuthorizedCheckoutReceipt(ref, grant);
    if (!receipt) return failure(404);
    return new Response(new Uint8Array(renderPaymentReceipt(receipt)), {
      headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${receiptFilename(receipt)}"` },
    });
  } catch {
    return failure(503);
  }
}
