// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  runtime: vi.fn(),
  balanceCheckout: vi.fn(),
  limit: vi.fn(),
  origin: vi.fn(),
}));

vi.mock("@/server/enrollment/config", () => ({
  getEnrollmentRuntimeConfig: () => mocks.runtime(),
}));
vi.mock("@/server/enrollment/service", () => ({
  startBalanceSettlementCheckout: (...args: unknown[]) => mocks.balanceCheckout(...args),
}));
vi.mock("@/server/ratelimit/limiter", () => ({
  consumeRateLimit: (...args: unknown[]) => mocks.limit(...args),
  extractHashedClientIp: () => "hashed-ip-balance",
}));
vi.mock("@/server/security/origin", () => ({
  verifySameOriginRequest: (...args: unknown[]) => mocks.origin(...args),
  resolveSafeAppOrigin: () => "https://www.lnabd.org",
}));

import { POST } from "./route";

function req(
  body: string | Record<string, unknown> = { balancePaymentToken: "tok-valid-balance-1234567890" }
) {
  return new NextRequest("https://www.lnabd.org/api/status/pay-balance", {
    method: "POST",
    headers: { origin: "https://www.lnabd.org", "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/status/pay-balance", () => {
  beforeEach(() => {
    mocks.origin.mockReturnValue(true);
    mocks.runtime.mockReturnValue({
      statusLookupEnabled: true,
      checkoutMode: "live",
    });
    mocks.limit.mockResolvedValue({ allowed: true });
    mocks.balanceCheckout.mockResolvedValue({
      applicationReference: "LNA-BOOK-0001",
      checkoutUrl: "https://checkout.pay.bka.sh/v1/BAL-001",
      amountPoisha: 650000,
      outcomeToken: "outcome-bal-1",
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects cross-origin requests (403), disabled checkout (503), rate limit (429), and malformed JSON (400)", async () => {
    mocks.origin.mockReturnValueOnce(false);
    expect((await POST(req())).status).toBe(403);

    mocks.runtime.mockReturnValueOnce({ statusLookupEnabled: false, checkoutMode: "live" });
    expect((await POST(req())).status).toBe(503);

    mocks.runtime.mockReturnValueOnce({ statusLookupEnabled: true, checkoutMode: "closed" });
    expect((await POST(req())).status).toBe(503);

    mocks.limit.mockResolvedValueOnce({ allowed: false });
    expect((await POST(req())).status).toBe(429);

    expect((await POST(req("{bad-json"))).status).toBe(400);
    expect(mocks.balanceCheckout).not.toHaveBeenCalled();
  });

  it("propagates server AppError (e.g. 409 PAYMENT_UNRESOLVED or INVALID_OWNERSHIP_TOKEN 403)", async () => {
    mocks.balanceCheckout.mockRejectedValueOnce(
      new AppError("Unresolved attempt exists", "PAYMENT_UNRESOLVED", 409)
    );
    const conflict = await POST(req());
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).code).toBe("PAYMENT_UNRESOLVED");
  });

  it("returns verified checkoutUrl and no-store cache headers on valid balance settlement request", async () => {
    const res = await POST(
      req({
        balancePaymentToken: "tok-valid-balance-1234567890",
        expectedOutstandingPoisha: 650000,
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(await res.json()).toEqual({
      ok: true,
      applicationReference: "LNA-BOOK-0001",
      checkoutUrl: "https://checkout.pay.bka.sh/v1/BAL-001",
      amountPoisha: 650000,
      outcomeToken: "outcome-bal-1",
    });
  });
});
