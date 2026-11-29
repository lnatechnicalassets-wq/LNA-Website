// @vitest-environment node
import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc, env } = vi.hoisted(() => ({ rpc: vi.fn(), env: vi.fn() }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
vi.mock("@/server/env", () => ({ parseCurrentServerEnv: env }));
import { POST } from "./route";
const secret = Buffer.alloc(32, 9);
const body = { type: "email.delivered", created_at: "2026-11-29T00:00:00Z", data: { email_id: "provider-1", tags: { lna_outbox_id: "e3200000-0000-4000-8000-000000000001" } } };
function request(raw = JSON.stringify(body), signature?: string) {
  const time = String(Math.floor(Date.now() / 1000));
  const signed = createHmac("sha256", secret).update(`msg_fixture.${time}.${raw}`).digest("base64");
  return new Request("https://lnabd.org/api/webhooks/resend", { method: "POST", body: raw, headers: { "svix-id": "msg_fixture", "svix-timestamp": time, "svix-signature": signature ?? `v1,${signed}` } });
}
beforeEach(() => { vi.resetAllMocks(); env.mockReturnValue({ EMAIL_DISPATCH_MODE: "live", RESEND_WEBHOOK_SECRET: `whsec_${secret.toString("base64")}` }); rpc.mockResolvedValue({ data: true, error: null }); });
describe("Resend webhook route", () => {
  it("rejects invalid signatures before database access", async () => { expect((await POST(request(undefined, "v1,invalid"))).status).toBe(400); expect(rpc).not.toHaveBeenCalled(); });
  it("persists verified metadata only; tags can reconcile an early event", async () => {
    expect((await POST(request())).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("record_email_delivery", { p_event_id: "msg_fixture", p_provider_id: "provider-1", p_type: "email.delivered", p_occurred_at: body.created_at, p_outbox_id: body.data.tags.lna_outbox_id });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain("svix-signature");
  });
  it("leaves duplicate event detection to the durable database key", async () => { await POST(request()); expect((await POST(request())).status).toBe(200); expect(rpc).toHaveBeenCalledTimes(2); });
  it("does not acknowledge failed database writes", async () => { rpc.mockResolvedValue({ data: null, error: { message: "db offline" } }); expect((await POST(request())).status).toBe(503); });
  it("ignores an unsupported but correctly signed event", async () => { expect((await POST(request(JSON.stringify({ type: "email.opened" })))).status).toBe(200); expect(rpc).not.toHaveBeenCalled(); });
  it("rejects oversized bodies and malformed signed JSON", async () => { expect((await POST(request("x".repeat(65537)))).status).toBe(400); expect((await POST(request("{"))).status).toBe(400); expect(rpc).not.toHaveBeenCalled(); });
  it("does not process live evidence in disabled mode", async () => { env.mockReturnValue({ EMAIL_DISPATCH_MODE: "disabled" }); expect((await POST(request())).status).toBe(503); expect(rpc).not.toHaveBeenCalled(); });
});
