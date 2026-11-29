// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({ read: vi.fn(), limit: vi.fn(), origin: vi.fn() }));
vi.mock("@/server/email/live-receipt", () => ({ getAuthorizedLiveReceipt: mocks.read }));
vi.mock("@/server/ratelimit/limiter", () => ({ consumeRateLimit: mocks.limit, extractHashedClientIp: () => "fixture-ip-hash" }));
vi.mock("@/server/security/origin", () => ({ verifySameOriginRequest: mocks.origin }));
import { POST } from "./route";
const request = (body = JSON.stringify({ token: "scoped-receipt-token-fixture" })) => new NextRequest("https://www.lnabd.org/api/receipts/access", { method: "POST", headers: { origin: "https://www.lnabd.org", "content-type": "application/json" }, body });
beforeEach(() => { vi.resetAllMocks(); mocks.origin.mockReturnValue(true); mocks.limit.mockResolvedValue({ allowed: true }); mocks.read.mockResolvedValue({ receipt_number: "LNA-R-TEST-0001" }); });
describe("Protected live receipt API", () => {
  it("requires same-origin requests before reading a receipt", async () => { mocks.origin.mockReturnValue(false); expect((await POST(request())).status).toBe(403); expect(mocks.read).not.toHaveBeenCalled(); });
  it("rate limits access and retains private no-store headers", async () => { mocks.limit.mockResolvedValue({ allowed: false }); const response = await POST(request()); expect(response.status).toBe(429); expect(response.headers.get("cache-control")).toBe("private, no-store"); expect(mocks.read).not.toHaveBeenCalled(); });
  it("rejects oversized bodies and public references used as grants", async () => { expect((await POST(request("x".repeat(4097)))).status).toBe(400); expect((await POST(request(JSON.stringify({ token: "LNA-ABCD-1234" })))).status).toBe(400); expect(mocks.read).not.toHaveBeenCalled(); });
  it("returns authorized receipt data without caching or referrer leakage", async () => { const response = await POST(request()); expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toBe("private, no-store"); expect(response.headers.get("referrer-policy")).toBe("no-referrer"); expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow"); expect(mocks.read).toHaveBeenCalledWith("scoped-receipt-token-fixture"); });
  it("uses the same unavailable response for invalid or revoked grants", async () => { mocks.read.mockResolvedValue(null); expect((await POST(request())).status).toBe(404); });
  it("fails closed with private headers when the access service is unavailable", async () => { mocks.limit.mockRejectedValue(new Error("fixture unavailable")); const response = await POST(request()); expect(response.status).toBe(503); expect(response.headers.get("cache-control")).toBe("private, no-store"); expect(mocks.read).not.toHaveBeenCalled(); });
});
