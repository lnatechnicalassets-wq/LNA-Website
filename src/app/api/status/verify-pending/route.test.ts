// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  runtime: vi.fn(),
  verifyPending: vi.fn(),
  limit: vi.fn(),
  origin: vi.fn(),
}));

vi.mock("@/server/enrollment/config", () => ({
  getEnrollmentRuntimeConfig: () => mocks.runtime(),
}));
vi.mock("@/server/enrollment/service", () => ({
  verifyPendingRecoveredAttempt: (...args: unknown[]) => mocks.verifyPending(...args),
}));
vi.mock("@/server/ratelimit/limiter", () => ({
  consumeRateLimit: (...args: unknown[]) => mocks.limit(...args),
  extractHashedClientIp: () => "hashed-ip-verify",
}));
vi.mock("@/server/security/origin", () => ({
  verifySameOriginRequest: (...args: unknown[]) => mocks.origin(...args),
  resolveSafeAppOrigin: () => "https://www.lnabd.org",
}));

import { POST } from "./route";

function req(
  body: Record<string, unknown> = { pendingVerifyToken: "tok-valid-pending-1234567890" }
) {
  return new NextRequest("https://www.lnabd.org/api/status/verify-pending", {
    method: "POST",
    headers: { origin: "https://www.lnabd.org", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/status/verify-pending", () => {
  beforeEach(() => {
    mocks.origin.mockReturnValue(true);
    mocks.runtime.mockReturnValue({ statusLookupEnabled: true });
    mocks.limit.mockResolvedValue({ allowed: true });
    mocks.verifyPending.mockResolvedValue({
      outcome: "confirmed",
      message: "Payment verified and recorded.",
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("enforces same-origin (403), disabled lookup (503), and rate limit (429)", async () => {
    mocks.origin.mockReturnValueOnce(false);
    expect((await POST(req())).status).toBe(403);

    mocks.runtime.mockReturnValueOnce({ statusLookupEnabled: false });
    expect((await POST(req())).status).toBe(503);

    mocks.limit.mockResolvedValueOnce({ allowed: false });
    expect((await POST(req())).status).toBe(429);
    expect(mocks.verifyPending).not.toHaveBeenCalled();
  });

  it("propagates AppError codes and returns server-verified gateway status", async () => {
    mocks.verifyPending.mockRejectedValueOnce(
      new AppError("Token expired", "INVALID_OWNERSHIP_TOKEN", 403)
    );
    expect((await POST(req())).status).toBe(403);

    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      ok: true,
      outcome: "confirmed",
      message: "Payment verified and recorded.",
    });
  });
});
