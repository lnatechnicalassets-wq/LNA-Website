// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc, verifyOutcome } = vi.hoisted(() => ({ rpc: vi.fn(), verifyOutcome: vi.fn() }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
vi.mock("@/server/env", () => ({ parseCurrentServerEnv: () => ({ APP_SECRET: "synthetic-test-secret-for-checkout-grants" }) }));
vi.mock("./service", () => ({ verifyEnrollmentOutcomeToken: verifyOutcome }));
import { getAuthorizedCheckoutReceipt, issueCheckoutReceiptGrant } from "./checkout-receipt";
import { signHmacToken } from "@/server/security/hmac";
const id = "e3300000-0000-4000-8000-000000000004";
const ref = "LNA-ABCD-1234";
const contact = { id, version: "0", email: "fixture@example.invalid", student_id: null };
const receipt = { receipt_number: "LNA-R-ABCD-1234", public_ref: ref, full_name: "Synthetic Fixture", course_title: "MTO", batch_name: "Batch 1", confirmed_at: "2026-11-29T00:00:00Z", issued_at: "2026-11-29T00:00:00Z", collected_poisha: "5000", payment_method: "bkash", transaction_id: "FIXTURE", is_test: false };
const grant = () => signHmacToken({ purpose: "checkout_receipt", ref, enrollmentId: id, version: "0" }, 3600);
beforeEach(() => { vi.resetAllMocks(); verifyOutcome.mockReturnValue({ publicRef: ref, enrollmentId: id }); rpc.mockResolvedValue({ data: contact, error: null }); });
describe("Checkout receipt browser grant", () => {
  it("issues a grant only for the newly created checkout and submitted contact", async () => {
    const token = await issueCheckoutReceiptGrant(ref, "signed-outcome", contact.email);
    expect(token).toBeTruthy();
    expect(rpc).toHaveBeenCalledWith("email_contact_snapshot", { p_id: id });
    rpc.mockResolvedValue({ data: receipt, error: null });
    expect(await getAuthorizedCheckoutReceipt(ref, token!)).toEqual(receipt);
    expect(rpc).toHaveBeenLastCalledWith("read_checkout_payment_receipt", { p_enrollment_id: id, p_version: "0" });
  });
  it("does not mint a grant for callback tokens, linked records or mismatched contacts", async () => {
    verifyOutcome.mockReturnValueOnce({ publicRef: ref, enrollmentId: id, paymentAttemptId: id });
    expect(await issueCheckoutReceiptGrant(ref, "signed-callback", contact.email)).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    expect(await issueCheckoutReceiptGrant(ref, "signed-outcome", "wrong@example.invalid")).toBeNull();
    rpc.mockResolvedValue({ data: { ...contact, student_id: id }, error: null });
    expect(await issueCheckoutReceiptGrant(ref, "signed-outcome", contact.email)).toBeNull();
  });
  it("rejects missing, tampered, expired, wrong-purpose and cross-application grants before DB access", async () => {
    const expired = signHmacToken({ purpose: "checkout_receipt", ref, enrollmentId: id, version: "0" }, -1);
    const outcome = signHmacToken({ scope: "enrollment_outcome", publicRef: ref, enrollmentId: id }, 3600);
    for (const token of [undefined, grant() + "x", expired, outcome]) expect(await getAuthorizedCheckoutReceipt(ref, token)).toBeNull();
    expect(await getAuthorizedCheckoutReceipt("LNA-OTHER-0001", grant())).toBeNull();
    expect(await getAuthorizedCheckoutReceipt("LNA-EFGH-5678", grant())).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("fails closed on missing or revoked receipts, mismatched references and test records", async () => {
    for (const data of [null, { ...receipt, public_ref: "LNA-EFGH-5678" }, { ...receipt, is_test: true }]) {
      rpc.mockResolvedValue({ data, error: null });
      expect(await getAuthorizedCheckoutReceipt(ref, grant())).toBeNull();
    }
  });
});
