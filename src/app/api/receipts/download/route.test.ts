// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({ read: vi.fn(), limit: vi.fn(), origin: vi.fn() }));
vi.mock("@/server/enrollment/checkout-receipt", async () => {
  const { z } = await import("zod");
  return { getAuthorizedCheckoutReceipt: mocks.read, checkoutReceiptRefSchema: z.string().regex(/^LNA-[A-Z0-9]{4}-[A-Z0-9]{4}$/), checkoutReceiptCookieName: (ref: string) => `lna_checkout_receipt_${ref}` };
});
vi.mock("@/server/ratelimit/limiter", () => ({ consumeRateLimit: mocks.limit, extractHashedClientIp: () => "fixture-ip-hash" }));
vi.mock("@/server/security/origin", () => ({ verifySameOriginRequest: mocks.origin }));
import { POST } from "./route";
import { renderPaymentReceipt } from "@/server/email/receipt";
const ref = "LNA-ABCD-1234";
const receipt = { receipt_number: "LNA-R-ABCD-1234", public_ref: ref, full_name: "Synthetic Fixture", course_title: "MTO", batch_name: "Batch 1", confirmed_at: "2026-11-29T00:00:00Z", issued_at: "2026-11-29T00:00:00Z", collected_poisha: "5000", payment_method: "bkash" as const, transaction_id: "FIXTURE", is_test: false };
const request = (body = JSON.stringify({ ref }), grant = true) => new NextRequest("https://www.lnabd.org/api/receipts/download", { method: "POST", headers: { origin: "https://www.lnabd.org", "content-type": "application/json", ...(grant ? { cookie: `lna_checkout_receipt_${ref}=fixture-token` } : {}) }, body });
beforeEach(() => { vi.resetAllMocks(); mocks.origin.mockReturnValue(true); mocks.limit.mockResolvedValue({ allowed: true }); mocks.read.mockResolvedValue(receipt); });
describe("Checkout receipt PDF download", () => {
  it("returns exactly the official PDF with private attachment headers", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="LNA-R-ABCD-1234.pdf"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(Buffer.from(await response.arrayBuffer()).equals(renderPaymentReceipt(receipt))).toBe(true);
    expect(mocks.read).toHaveBeenCalledWith(ref, "fixture-token");
  });
  it("rejects cross-origin, excessive, oversized and missing-grant requests before receipt access", async () => {
    mocks.origin.mockReturnValueOnce(false); expect((await POST(request())).status).toBe(403);
    mocks.limit.mockResolvedValueOnce({ allowed: false }); expect((await POST(request())).status).toBe(429);
    expect((await POST(request("x".repeat(1025)))).status).toBe(400);
    expect((await POST(request(JSON.stringify({ ref, token: "copied-outcome-token" })))).status).toBe(400);
    expect((await POST(request(undefined, false))).status).toBe(404);
    expect(mocks.read).not.toHaveBeenCalled();
  });
  it("does not expose details of revoked grants or internal failures", async () => {
    mocks.read.mockResolvedValueOnce(null); expect((await POST(request())).status).toBe(404);
    mocks.read.mockRejectedValueOnce(new Error("private details")); const res = await POST(request());
    expect(res.status).toBe(503); expect(await res.json()).toEqual({ ok: false });
  });
});
