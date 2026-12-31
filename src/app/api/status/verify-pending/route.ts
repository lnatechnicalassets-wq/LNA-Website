import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { getEnrollmentRuntimeConfig } from "@/server/enrollment/config";
import { verifyPendingRecoveredAttempt } from "@/server/enrollment/service";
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
  if (!runtime.statusLookupEnabled) {
    return NextResponse.json(
      { ok: false, code: "STATUS_LOOKUP_DISABLED", message: "Status verification is unavailable." },
      { status: 503, headers: noStoreHeaders }
    );
  }

  const limit = await consumeRateLimit(
    "status_verify_pending_ip",
    extractHashedClientIp(request.headers),
    { maxRequests: 15, windowSeconds: 900 }
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: "Too many verification checks. Try again shortly.",
      },
      { status: 429, headers: noStoreHeaders }
    );
  }

  const body = await request.json().catch(() => null);
  try {
    const result = await verifyPendingRecoveredAttempt(body, {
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
      { ok: false, code: "VERIFY_FAILED", message: "Unable to verify payment status right now." },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
