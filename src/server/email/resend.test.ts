// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { openEmailPayload, sealEmailPayload } from "./transport-security.mjs";
const { env } = vi.hoisted(() => ({ env: vi.fn() }));
vi.mock("@/server/env", () => ({ parseCurrentServerEnv: env }));
import { dispatchEmailOutboxById, renderConfirmationEmailContent } from "./resend";
import { renderPaymentReceipt } from "./receipt";

const id = "e3200000-0000-4000-8000-000000000001";
const key = Buffer.alloc(32, 7).toString("base64");
const payload = { public_ref: "LNA-ABCD-1234", full_name: "Samira <Rahman>", course_title: "MTO", batch_name: "Batch 1", venue: "Campus", start_date: "2026-12-01", payable_poisha: "550000", payment_method: "bkash" as const };
const config = { NODE_ENV: "test", EMAIL_DISPATCH_MODE: "live", APP_URL: "https://lnabd.org", APP_SECRET: "test-only-secret-at-least-32-characters", RESEND_API_KEY: "test-only", RESEND_FROM_EMAIL: "admissions@mail.lnabd.org", RESEND_WEBHOOK_SECRET: `whsec_${Buffer.alloc(32, 9).toString("base64")}`, EMAIL_PAYLOAD_ENCRYPTION_KEY: key, EMAIL_PROVIDER_LIMITS_VERIFIED: "true", EMAIL_DAILY_SEND_LIMIT: 100, EMAIL_MONTHLY_SEND_LIMIT: 3000, EMAIL_RECOVERY_DAILY_LIMIT: 10, EMAIL_NOTICE_DAILY_LIMIT: 10, EMAIL_MIN_SEND_INTERVAL_MS: 1000 };
const receipt = { receipt_number: "LNA-R-ABCD-1234", public_ref: payload.public_ref, full_name: "Original fixture name", course_title: payload.course_title, batch_name: payload.batch_name, confirmed_at: "2026-11-29T00:00:00Z", issued_at: "2026-11-29T00:00:00Z", collected_poisha: payload.payable_poisha, payment_method: "bkash" as const, transaction_id: "FIXTURE-TRANSACTION", is_test: false };
function stub(overrides: Record<string, unknown> = {}, finish = true, begin = true, receiptData: unknown = receipt) {
  const row = { id, template: "enrollment_confirmed_paid", recipient_email: "learner@example.invalid", idempotency_key: `confirmation:${id}`, dispatch_token: id, payload, ...overrides };
  const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
    if (fn === "claim_operational_email") return { data: overrides.status === "sent" ? { status: "sent", provider_message_id: "message-existing" } : { status: "claimed", outbox: row }, error: null };
    if (fn === "read_operational_email_receipt") return { data: receiptData, error: null };
    if (fn === "prepare_operational_email") return { data: args.p_ciphertext, error: null };
    if (fn === "begin_operational_email_request") return { data: begin, error: null };
    if (fn === "finish_operational_email") return { data: finish, error: null };
    throw new Error(`Unexpected RPC ${fn}`);
  });
  return { rpc, admin: { rpc } as unknown as SupabaseClient };
}
beforeEach(() => { vi.resetAllMocks(); env.mockReturnValue({ ...config }); });
afterEach(() => vi.unstubAllGlobals());

describe("Operational email transport", () => {
  it("renders escaped branded HTML and protected status access, with attachment copy only when appropriate", () => {
    const result = renderConfirmationEmailContent("enrollment_confirmed_paid", payload, config.APP_URL);
    expect(result.html).toContain("Samira &lt;Rahman&gt;");
    expect(result.html).not.toContain("<Rahman>");
    expect(result.html).toContain("/images/brand/logo.png");
    expect(result.text).toContain("BDT 5,500");
    expect(result.text).toContain("/status?ref=LNA-ABCD-1234");
    expect(result.text).toContain("secure email verification");
    expect(result.text).not.toContain("attached as a PDF");
    expect(renderConfirmationEmailContent("enrollment_confirmed_paid", payload, config.APP_URL, true).text).toContain("attached as a PDF");
  });
  it("uses batch terminology in both paid and free confirmation formats", () => {
    const paid = renderConfirmationEmailContent("enrollment_confirmed_paid", payload, config.APP_URL, true);
    const free = renderConfirmationEmailContent("enrollment_confirmed_free", { ...payload, payable_poisha: "0", payment_method: "free" }, config.APP_URL);
    for (const format of ["html", "text"] as const) {
      expect(paid[format]).toContain("Your payment has been verified and your seat in the batch is confirmed.");
      expect(free[format]).toContain("Your place in the selected Lead Nation Academy batch is confirmed.");
      expect(paid[format]).not.toMatch(/\bcohort\b/i);
      expect(free[format]).not.toMatch(/\bcohort\b/i);
    }
  });
  it("does not imply a payment for full fee waiver", () => {
    const result = renderConfirmationEmailContent("enrollment_confirmed_free", { ...payload, payable_poisha: "0", payment_method: "full_fee_waiver" }, config.APP_URL);
    expect(result.text).toContain("full fee waiver"); expect(result.text).not.toContain("live receipt");
  });
  it("disabled sending never claims or contacts the provider", async () => {
    env.mockReturnValue({ ...config, EMAIL_DISPATCH_MODE: "disabled" });
    const { rpc, admin } = stub(); const send = vi.fn();
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } })).toMatchObject({ skipped: true, mode: "disabled" });
    expect(rpc).not.toHaveBeenCalled(); expect(send).not.toHaveBeenCalled();
  });
  it("requires verified limits and an encryption key for live sends", async () => {
    env.mockReturnValue({ ...config, EMAIL_PROVIDER_LIMITS_VERIFIED: "false" });
    const { rpc, admin } = stub();
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin })).toMatchObject({ error: "EMAIL_CONFIGURATION_REQUIRED" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("already accepted intent never sends again", async () => {
    const { admin } = stub({ status: "sent" }); const send = vi.fn();
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } })).toMatchObject({ sent: true, alreadySent: true });
    expect(send).not.toHaveBeenCalled();
  });
  it("freezes the official PDF in the exact encrypted provider payload and sends one message", async () => {
    const { rpc, admin } = stub(); const send = vi.fn().mockResolvedValue({ id: "message-1" });
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } })).toMatchObject({ sent: true });
    const prepared = rpc.mock.calls.find(([fn]) => fn === "prepare_operational_email")![1];
    expect(String(prepared.p_ciphertext)).not.toContain(payload.full_name);
    expect(openEmailPayload(String(prepared.p_ciphertext), key, `message:${id}`)).toMatchObject({ to: ["learner@example.invalid"] });
    expect(send.mock.calls[0][0]).toMatchObject({ idempotencyKey: `confirmation:${id}`, tags: [{ name: "lna_outbox_id", value: id }] });
    const sent = send.mock.calls[0][0];
    expect(sent.attachments).toHaveLength(1);
    expect(sent.attachments[0].filename).toBe("LNA-R-ABCD-1234.pdf");
    expect(Buffer.from(sent.attachments[0].content, "base64").equals(renderPaymentReceipt(receipt))).toBe(true);
    expect(openEmailPayload(String(prepared.p_ciphertext), key, `message:${id}`)).toMatchObject({ attachments: sent.attachments });
    expect(String(prepared.p_ciphertext)).not.toContain(sent.attachments[0].content);
    expect(String(prepared.p_ciphertext)).toMatch(/^v2\./);
    expect(rpc).toHaveBeenCalledWith("finish_operational_email", expect.objectContaining({ p_outcome: "accepted", p_provider_id: "message-1" }));
  });
  it("serializes one real Resend API request with the official PDF attachment", async () => {
    const { admin } = stub();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "fixture-provider-id" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin })).toMatchObject({ sent: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(options.headers["Idempotency-Key"]).toBe(`confirmation:${id}`);
    const message = JSON.parse(options.body);
    expect(message.attachments).toHaveLength(1);
    expect(Buffer.from(message.attachments[0].content, "base64").equals(renderPaymentReceipt(receipt))).toBe(true);
  });
  it("preserves the old M32 encrypted message exactly without adding a PDF to a previous idempotency key", async () => {
    const frozen = { from: "LNA <admissions@mail.lnabd.org>", to: ["learner@example.invalid"], subject: "Original", html: "<p>Original</p>", text: "Original", tags: [{ name: "lna_outbox_id", value: id }] };
    const { admin, rpc } = stub({ message_ciphertext: sealEmailPayload(frozen, key, `message:${id}`), payload: {} });
    const send = vi.fn().mockResolvedValue({ id: "message-original" });
    await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } });
    expect(send).toHaveBeenCalledWith({ ...frozen, idempotencyKey: `confirmation:${id}` });
    expect(rpc.mock.calls.some(([fn]) => fn === "prepare_operational_email")).toBe(false);
  });
  it("retries a frozen PDF without regenerating it or changing the provider key", async () => {
    const first = stub(); const send = vi.fn().mockResolvedValue({ id: "message-1" });
    await dispatchEmailOutboxById(id, { adminOverride: first.admin, senderOverride: { send } });
    const ciphertext = first.rpc.mock.calls.find(([fn]) => fn === "prepare_operational_email")![1].p_ciphertext;
    const second = stub({ message_ciphertext: ciphertext }, true, true, null);
    await dispatchEmailOutboxById(id, { adminOverride: second.admin, senderOverride: { send } });
    expect(send.mock.calls[1][0]).toEqual(send.mock.calls[0][0]);
    expect(second.rpc.mock.calls.some(([fn]) => fn === "read_operational_email_receipt" || fn === "prepare_operational_email")).toBe(false);
  });
  it.each([[null], [{ ...receipt, is_test: true }], [{ ...receipt, collected_poisha: "1" }], [{ ...receipt, public_ref: "LNA-OTHER-0001" }]])("blocks missing, test, mismatched or malformed receipts before send", async (data) => {
    const { rpc, admin } = stub({}, true, true, data); const send = vi.fn();
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } })).toMatchObject({ sent: false, error: "EMAIL_RECEIPT_UNAVAILABLE" });
    expect(send).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("finish_operational_email", expect.objectContaining({ p_outcome: "preparation_failed" }));
  });
  it("does not attach a receipt to a free or fully waived registration", async () => {
    const { rpc, admin } = stub({ template: "enrollment_confirmed_free", payload: { ...payload, payable_poisha: "0", payment_method: "full_fee_waiver" } });
    const send = vi.fn().mockResolvedValue({ id: "message-free" });
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } })).toMatchObject({ sent: true });
    expect(send.mock.calls[0][0]).not.toHaveProperty("attachments");
    expect(rpc.mock.calls.some(([fn]) => fn === "read_operational_email_receipt")).toBe(false);
  });
  it("refuses a message encrypted for a different outbox", async () => {
    const { rpc, admin } = stub({ message_ciphertext: sealEmailPayload({}, key, "message:other") }); const send = vi.fn();
    await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } });
    expect(send).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("finish_operational_email", expect.objectContaining({ p_outcome: "preparation_failed" }));
  });
  it("contact/lease rejection immediately before send prevents network access", async () => {
    const { admin } = stub({}, true, false); const send = vi.fn();
    await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } });
    expect(send).not.toHaveBeenCalled();
  });
  it("provider timeout is unknown, never an automatically retryable failure", async () => {
    const { rpc, admin } = stub(); const send = vi.fn().mockRejectedValue(new Error("timeout contains sensitive provider detail"));
    const result = await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } });
    expect(result).toMatchObject({ sent: false, unknown: true });
    expect(rpc).toHaveBeenCalledWith("finish_operational_email", expect.objectContaining({ p_outcome: "unknown", p_retryable: false, p_error: "EMAIL_PROVIDER_OUTCOME_UNKNOWN" }));
    expect(JSON.stringify(rpc.mock.calls)).not.toContain("sensitive provider detail");
  });
  it.each([[429, "failed", true], [400, "failed", false], [500, "unknown", false], [409, "unknown", false]])("classifies HTTP %s conservatively", async (status, outcome, retryable) => {
    const { rpc, admin } = stub(); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "provider detail" }), { status })));
    await dispatchEmailOutboxById(id, { adminOverride: admin });
    expect(rpc).toHaveBeenCalledWith("finish_operational_email", expect.objectContaining({ p_outcome: outcome, p_retryable: retryable }));
  });
  it("finalization uncertainty never reports confirmed success", async () => {
    const { admin } = stub({}, false); const send = vi.fn().mockResolvedValue({ id: "message-1" });
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin, senderOverride: { send } })).toMatchObject({ sent: false, unknown: true, error: "EMAIL_FINALIZATION_UNCONFIRMED" });
  });
  it("mock dispatch does not use the network", async () => {
    env.mockReturnValue({ ...config, EMAIL_DISPATCH_MODE: "mock" }); const { admin } = stub(); const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin })).toMatchObject({ sent: true, mode: "mock" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("production mock mode fails closed", async () => {
    env.mockReturnValue({ ...config, EMAIL_DISPATCH_MODE: "mock", NODE_ENV: "production" }); const { admin, rpc } = stub();
    expect(await dispatchEmailOutboxById(id, { adminOverride: admin })).toMatchObject({ skipped: true }); expect(rpc).not.toHaveBeenCalled();
  });
});
