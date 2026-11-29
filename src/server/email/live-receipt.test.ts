// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
vi.mock("@/server/env", () => ({ parseCurrentServerEnv: () => ({ APP_SECRET: "receipt-test-key-at-least-32-characters" }) }));
import { createReceiptAccessToken, getAuthorizedLiveReceipt } from "./live-receipt";
import { signHmacToken } from "@/server/security/hmac";
const scope = { enrollment_id: "e3200000-0000-4000-8000-000000000001", version: "0", student_id: null, student_version: null };
const receipt = { receipt_number: "LNA-R-ABCD-1234", public_ref: "LNA-ABCD-1234", full_name: "Fixture", course_title: "MTO", batch_name: "Original batch", confirmed_at: "2026-11-29T00:00:00Z", issued_at: "2026-11-29T00:00:00Z", collected_poisha: "750000", payment_method: "cash", is_test: false };
beforeEach(() => { vi.resetAllMocks(); rpc.mockResolvedValue({ data: receipt, error: null }); });
afterEach(() => vi.useRealTimers());
describe("Scoped live receipts", () => {
  it("rejects guessed references and tampered grants without reading receipts", async () => { expect(await getAuthorizedLiveReceipt("LNA-ABCD-1234")).toBeNull(); expect(await getAuthorizedLiveReceipt(createReceiptAccessToken(scope) + "x")).toBeNull(); expect(rpc).not.toHaveBeenCalled(); });
  it("requires the receipt-specific purpose", async () => { expect(await getAuthorizedLiveReceipt(signHmacToken({ ...scope, purpose: "checkout" }, 1200))).toBeNull(); expect(rpc).not.toHaveBeenCalled(); });
  it("validates current contact versions at the database, not only the signature", async () => { expect(await getAuthorizedLiveReceipt(createReceiptAccessToken(scope))).toEqual(receipt); expect(rpc).toHaveBeenCalledWith("read_live_payment_receipt", { p_enrollment_id: scope.enrollment_id, p_version: "0", p_student_id: null, p_student_version: null }); rpc.mockResolvedValue({ data: null, error: null }); expect(await getAuthorizedLiveReceipt(createReceiptAccessToken(scope))).toBeNull(); });
  it("expires receipt grants after twenty minutes", async () => { vi.useFakeTimers(); const token = createReceiptAccessToken(scope); vi.advanceTimersByTime(20 * 60_000 + 1000); expect(await getAuthorizedLiveReceipt(token)).toBeNull(); expect(rpc).not.toHaveBeenCalled(); });
});
