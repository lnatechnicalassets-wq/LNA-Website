import { NextResponse, type NextRequest } from "next/server";
import { matchesQuestionVersion, staleQuestionsMessage } from "@/lib/enrollment/program-questions";
import { loadProgramQuestionSets } from "@/server/enrollment/program-questions";
import { normalizeEmail } from "@/lib/enrollment/status";
import { AppError } from "@/lib/errors";
import { getEnrollmentRuntimeConfig } from "@/server/enrollment/config";
import { startEnrollmentCheckout, submitManualBkashEnrollment } from "@/server/enrollment/service";
import {
  checkoutReceiptCookieName,
  checkoutReceiptLifetime,
  issueCheckoutReceiptGrant,
} from "@/server/enrollment/checkout-receipt";
import { consumeRateLimit, extractHashedClientIp } from "@/server/ratelimit/limiter";
import { resolveSafeAppOrigin, verifySameOriginRequest } from "@/server/security/origin";

export async function POST(request: NextRequest) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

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
  const hashedIp = extractHashedClientIp(request.headers);
  const ipLimit = await consumeRateLimit("enroll_ip", hashedIp, {
    maxRequests: 15,
    windowSeconds: 900,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: "Too many enrollment requests. Please wait a few minutes and try again.",
      },
      { status: 429, headers: noStoreHeaders }
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error("Invalid request body");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", message: "Invalid JSON request body." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const expectedPayablePoisha = body.expectedPayablePoisha;
  const freeRequested = expectedPayablePoisha === 0;
  if (
    !freeRequested &&
    (!runtime.submissionEnabled ||
      (runtime.checkoutMode === "closed" && !runtime.manualPaymentEnabled))
  ) {
    return NextResponse.json(
      {
        ok: false,
        code: "CHECKOUT_CLOSED",
        message: "Paid online enrollment is currently closed.",
      },
      { status: 503, headers: noStoreHeaders }
    );
  }
  if (
    typeof expectedPayablePoisha !== "number" ||
    !Number.isSafeInteger(expectedPayablePoisha) ||
    expectedPayablePoisha < 0
  ) {
    return NextResponse.json(
      {
        ok: false,
        code: "FEE_CONFIRMATION_REQUIRED",
        message: "Review the current fee before applying.",
      },
      { status: 400, headers: noStoreHeaders }
    );
  }
  if (body.policyAccepted !== true) {
    return NextResponse.json(
      {
        ok: false,
        code: "POLICY_ACCEPTANCE_REQUIRED",
        message: "Accept the enrollment terms and privacy policy before applying.",
      },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const rawEmail = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  const rawCourseId = typeof body.courseId === "string" ? body.courseId.trim() : "";
  if (rawEmail) {
    const emailLimit = await consumeRateLimit("enroll_email", `${rawEmail}:${rawCourseId}`, {
      maxRequests: 8,
      windowSeconds: 900,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: "RATE_LIMITED",
          message: "Too many attempts for this email address. Please wait before trying again.",
        },
        { status: 429, headers: noStoreHeaders }
      );
    }
  }

  const rawPaymentOption =
    body.paymentOption === "free" ||
    body.paymentOption === "booking" ||
    body.paymentOption === "full_payment" ||
    body.paymentOption === "installment"
      ? body.paymentOption
      : undefined;

  if (body.paymentOption !== undefined && !rawPaymentOption) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_PAYMENT_OPTION",
        message: "Select a valid payment option.",
      },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const rawExpectedTotalFeePoisha =
    typeof body.expectedTotalFeePoisha === "number" &&
    Number.isSafeInteger(body.expectedTotalFeePoisha) &&
    body.expectedTotalFeePoisha >= 0
      ? body.expectedTotalFeePoisha
      : undefined;

  try {
    const config = await loadProgramQuestionSets([rawCourseId]);
    const programQuestionsSnapshot = Object.hasOwn(config.programQuestions, rawCourseId)
      ? config.programQuestions[rawCourseId]
      : [];
    const version = Object.hasOwn(config.programQuestionVersions, rawCourseId)
      ? config.programQuestionVersions[rawCourseId]
      : 0;
    if (!matchesQuestionVersion(version, body.questionVersion)) {
      throw new AppError(staleQuestionsMessage, "STALE_APPLICATION_QUESTIONS", 409);
    }
    const result =
      freeRequested || runtime.manualPaymentEnabled
        ? await submitManualBkashEnrollment(body, {
            programQuestionsSnapshot,
            expectedPayablePoisha,
          })
        : await startEnrollmentCheckout(body, {
            origin: resolveSafeAppOrigin(request),
            programQuestionsSnapshot,
            expectedPayablePoisha,
            ...(rawPaymentOption ? { paymentOption: rawPaymentOption } : {}),
            ...(rawExpectedTotalFeePoisha !== undefined
              ? { expectedTotalFeePoisha: rawExpectedTotalFeePoisha }
              : {}),
          });

    const response = NextResponse.json(
      { ok: true, ...result },
      { status: 200, headers: noStoreHeaders }
    );
    if (!result.isFree && !runtime.manualPaymentEnabled && result.checkoutUrl) {
      // Receipt access is optional: never fail an already-created payment session.
      const grant = await issueCheckoutReceiptGrant(
        result.applicationReference,
        result.outcomeToken,
        rawEmail
      ).catch(() => null);
      if (grant)
        response.cookies.set(checkoutReceiptCookieName(result.applicationReference), grant, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production" || request.nextUrl.protocol === "https:",
          sameSite: "lax",
          path: "/",
          maxAge: checkoutReceiptLifetime,
        });
    }
    return response;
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
        message: "Unable to process your enrollment right now. Please try again shortly.",
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
