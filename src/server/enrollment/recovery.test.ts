// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { openEmailPayload } from "@/server/email/transport-security.mjs";
const { rpc, env } = vi.hoisted(() => ({ rpc: vi.fn(), env: vi.fn() }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
vi.mock("@/server/env", () => ({ parseCurrentServerEnv: env }));
import { hashRecoveryToken, redeemApplicationRecovery, sendApplicationRecovery } from "./recovery";
const key = Buffer.alloc(32, 3).toString("base64");
const config = { NODE_ENV: "production", EMAIL_DISPATCH_MODE: "live", APP_URL: "https://lnabd.org", APP_SECRET: "test-secret-at-least-32-characters", RESEND_FROM_EMAIL: "admissions@mail.lnabd.org", RESEND_API_KEY: "test-only", RESEND_WEBHOOK_SECRET: `whsec_${Buffer.alloc(32, 9).toString("base64")}`, EMAIL_PAYLOAD_ENCRYPTION_KEY: key, EMAIL_PROVIDER_LIMITS_VERIFIED: "true", EMAIL_DAILY_SEND_LIMIT: 100, EMAIL_MONTHLY_SEND_LIMIT: 3000, EMAIL_RECOVERY_DAILY_LIMIT: 10, EMAIL_NOTICE_DAILY_LIMIT: 10 };
beforeEach(() => { vi.resetAllMocks(); env.mockReturnValue({ ...config }); vi.stubGlobal("fetch", vi.fn()); });
afterEach(() => vi.unstubAllGlobals());
describe("Durable application recovery", () => {
  it("queues a digest and encrypted token without direct sending or raw-token storage", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    await sendApplicationRecovery("student@example.invalid", "");
    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe("queue_application_recovery");
    const secret = openEmailPayload(args.p_private_payload, key, `recovery:${args.p_id}`) as { token: string };
    expect(secret.token).toMatch(/^[a-f0-9]{64}$/);
    expect(args.p_token_hash).toBe(hashRecoveryToken(secret.token));
    expect(args.p_email_key).toMatch(/^[a-f0-9]{24}$/);
    expect(args.p_reference).toBeNull(); expect(args.p_limit).toBe(10);
    expect(JSON.stringify(rpc.mock.calls)).not.toContain(secret.token);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not expose database rejection or contact existence", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    expect(await sendApplicationRecovery("unknown@example.invalid", "")).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(["mock", "disabled"])("does not issue real recovery work in %s mode", async (mode) => {
    env.mockReturnValue({ ...config, EMAIL_DISPATCH_MODE: mode });
    await sendApplicationRecovery("student@example.invalid", ""); expect(rpc).not.toHaveBeenCalled();
  });
  it("requires verified configuration and HTTPS in production", async () => {
    env.mockReturnValue({ ...config, APP_URL: "http://lnabd.org" });
    await sendApplicationRecovery("student@example.invalid", ""); expect(rpc).not.toHaveBeenCalled();
  });
  it("redeems only by digest and strips unexpected personal fields", async () => {
    rpc.mockResolvedValue({ data: { applications: [{ reference: "LNA-ABCD-0001", course: "MTO", batch: "Batch 1", status: "confirmed", paymentStatus: "verified", email: "hidden@example.invalid" }] }, error: null });
    const token = "b".repeat(64);
    expect(await redeemApplicationRecovery(token)).toEqual([{ reference: "LNA-ABCD-0001", course: "MTO", batch: "Batch 1", status: "confirmed", paymentStatus: "verified" }]);
    expect(rpc).toHaveBeenCalledWith("redeem_application_recovery_with_receipts", { p_token_hash: hashRecoveryToken(token) });
  });
  it("adds a short-lived receipt grant only for a server-authorized financial owner", async () => {
    rpc.mockResolvedValue({ data: { applications: [{ reference: "LNA-ABCD-0001", course: "MTO", batch: "Batch 1", status: "confirmed", paymentStatus: "verified" }], receipt_scopes: [{ reference: "LNA-ABCD-0001", scope: { enrollment_id: "e3200000-0000-4000-8000-000000000001", version: "0", student_id: null, student_version: null } }] }, error: null });
    const result = await redeemApplicationRecovery("b".repeat(64));
    expect(result?.[0].receiptToken).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(JSON.stringify(result)).not.toContain("hidden@example.invalid");
  });
});
