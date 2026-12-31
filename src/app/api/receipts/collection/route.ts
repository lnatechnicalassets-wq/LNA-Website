import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAuthorizedCollectionReceipt } from "@/server/email/live-receipt";
import { receiptFilename, renderPaymentReceipt } from "@/server/email/receipt";
import { consumeRateLimit, extractHashedClientIp } from "@/server/ratelimit/limiter";
import { readBoundedUtf8 } from "@/server/security/bounded-body";
import { verifySameOriginRequest } from "@/server/security/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOriginRequest(request)) {
      return NextResponse.json({ ok: false }, { status: 403, headers });
    }
    const rate = await consumeRateLimit("live_receipt_ip", extractHashedClientIp(request.headers), {
      maxRequests: 20,
      windowSeconds: 900,
    });
    if (!rate.allowed) {
      return NextResponse.json({ ok: false }, { status: 429, headers });
    }
    const raw = await readBoundedUtf8(request, 4096);
    if (raw === null) return NextResponse.json({ ok: false }, { status: 400, headers });
    const parsed = z
      .object({
        token: z.string().min(20).max(4096),
        format: z.enum(["json", "pdf"]).default("json"),
      })
      .safeParse(
        await Promise.resolve()
          .then(() => JSON.parse(raw))
          .catch(() => null)
      );
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400, headers });
    }

    const receipt = await getAuthorizedCollectionReceipt(parsed.data.token);
    if (!receipt) {
      return NextResponse.json(
        {
          ok: false,
          message: "Receipt access expired or unavailable. Request a new secure application link.",
        },
        { status: 404, headers }
      );
    }

    if (parsed.data.format === "pdf") {
      return new Response(new Uint8Array(renderPaymentReceipt(receipt)), {
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${receiptFilename(receipt)}"`,
        },
      });
    }

    return NextResponse.json({ ok: true, receipt }, { headers });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Receipt temporarily unavailable." },
      { status: 503, headers }
    );
  }
}
