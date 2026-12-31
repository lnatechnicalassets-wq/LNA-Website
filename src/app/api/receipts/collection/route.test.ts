// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  readCollectionReceipt: vi.fn(),
  limit: vi.fn(),
  origin: vi.fn(),
}));

vi.mock("@/server/email/live-receipt", () => ({
  getAuthorizedCollectionReceipt: (...args: unknown[]) => mocks.readCollectionReceipt(...args),
}));
vi.mock("@/server/ratelimit/limiter", () => ({
  consumeRateLimit: (...args: unknown[]) => mocks.limit(...args),
  extractHashedClientIp: () => "hashed-ip-col-receipt",
}));
vi.mock("@/server/security/origin", () => ({
  verifySameOriginRequest: (...args: unknown[]) => mocks.origin(...args),
}));

import { POST } from "./route";

const VALID_RECEIPT = {
  receipt_number: "LNA-R-BOOK-0001",
  public_ref: "LNA-BOOK-0001",
  full_name: "Nadia Sultana",
  course_title: "MTO Readiness",
  batch_name: "Batch 1",
  confirmed_at: "2027-01-03T10:00:00+06:00",
  issued_at: "2027-01-03T10:00:05+06:00",
  collected_poisha: "100000",
  agreed_total_fee_poisha: "750000",
  total_paid_poisha: "100000",
  outstanding_poisha: "650000",
  collection_kind: "booking" as const,
  payment_method: "bkash" as const,
  transaction_id: "TRX-BOOK-01",
  is_test: false,
};

function req(body: unknown = { token: "scoped-collection-receipt-token-1234", format: "json" }) {
  return new NextRequest("https://www.lnabd.org/api/receipts/collection", {
    method: "POST",
    headers: { origin: "https://www.lnabd.org", "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/receipts/collection", () => {
  beforeEach(() => {
    mocks.origin.mockReturnValue(true);
    mocks.limit.mockResolvedValue({ allowed: true });
    mocks.readCollectionReceipt.mockResolvedValue(VALID_RECEIPT);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("blocks cross-origin requests (403), rate limit exhaustion (429), and short/oversized tokens (400)", async () => {
    mocks.origin.mockReturnValueOnce(false);
    expect((await POST(req())).status).toBe(403);

    mocks.limit.mockResolvedValueOnce({ allowed: false });
    expect((await POST(req())).status).toBe(429);

    expect((await POST(req({ token: "LNA-SHORT" }))).status).toBe(400);
    expect((await POST(req("x".repeat(4097)))).status).toBe(400);
    expect(mocks.readCollectionReceipt).not.toHaveBeenCalled();
  });

  it("returns 404 when collection receipt token is invalid, revoked, or unavailable", async () => {
    mocks.readCollectionReceipt.mockResolvedValueOnce(null);
    const res = await POST(req());
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns JSON collection receipt and PDF attachment download safely with private no-store headers", async () => {
    const jsonRes = await POST(
      req({ token: "scoped-collection-receipt-token-1234", format: "json" })
    );
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.headers.get("cache-control")).toBe("private, no-store");
    expect(jsonRes.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const payload = await jsonRes.json();
    expect(payload.ok).toBe(true);
    expect(payload.receipt.receipt_number).toBe("LNA-R-BOOK-0001");

    const pdfRes = await POST(
      req({ token: "scoped-collection-receipt-token-1234", format: "pdf" })
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toBe("application/pdf");
    expect(pdfRes.headers.get("content-disposition")).toContain('filename="LNA-R-BOOK-0001.pdf"');
    const bytes = Buffer.from(await pdfRes.arrayBuffer());
    expect(bytes.toString("ascii").startsWith("%PDF-1.7")).toBe(true);
  });
});
