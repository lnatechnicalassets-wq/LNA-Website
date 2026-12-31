import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { getEnrollmentRuntimeConfig } from "@/server/enrollment/config";
import { startBalanceSettlementCheckout } from "@/server/enrollment/service";
import { consumeRateLimit, extractHashedClientIp } from "@/server/ratelimit/limiter";
import { resolveSafeAppOrigin, verifySameOriginRequest } from "@/server/security/origin";

const noStoreHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      {
        ok: false,
        code: "CSRF_ORIGIN_MISMATCH",
        message: "Cross-origin requests are not allowed.",
      },
      { status: 403, headers: noStoreHeaders }
    );
  }

  const runtime = getEnrollmentRuntimeConfig();
  if (!runtime.statusLookupEnabled || runtime.checkoutMode === "closed") {
    return NextResponse.json(
      {
        ok: false,
        code: "CHECKOUT_CLOSED",
        message: "Online balance payment is currently unavailable.",
      },
      { status: 503, headers: noStoreHeaders }
    );
  }

  const limit = await consumeRateLimit(
    "status_pay_balance_ip",
    extractHashedClientIp(request.headers),
    { maxRequests: 15, windowSeconds: 900 }
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: "Too many balance payment attempts. Please wait a few minutes and try again.",
      },
      { status: 429, headers: noStoreHeaders }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", message: "Invalid JSON request body." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  try {
    const result = await startBalanceSettlementCheckout(body, {
      origin: resolveSafeAppOrigin(request),
    });
    return NextResponse.json({ ok: true, ...result }, { status: 200, headers: noStoreHeaders });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(
        { ok: false, code: err.code, message: err.message },
        { status: err.statusCode, headers: noStoreHeaders }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        code: "INTERNAL_ERROR",
        message: "Unable to initiate bKash balance settlement right now.",
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
