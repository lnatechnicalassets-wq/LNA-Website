// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { rpc, dispatch, env } = vi.hoisted(() => ({ rpc: vi.fn(), dispatch: vi.fn(), env: vi.fn() }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
vi.mock("@/server/env", () => ({ parseCurrentServerEnv: env }));
vi.mock("./resend", () => ({ dispatchEmailOutboxById: dispatch }));
import { runEmailWorker } from "./worker";
const config = { EMAIL_DISPATCH_MODE: "live", NODE_ENV: "test", EMAIL_PAYLOAD_ENCRYPTION_KEY: Buffer.alloc(32, 3).toString("base64"), EMAIL_PROVIDER_LIMITS_VERIFIED: "true", EMAIL_DAILY_SEND_LIMIT: 100, EMAIL_MONTHLY_SEND_LIMIT: 3000, EMAIL_RECOVERY_DAILY_LIMIT: 10, EMAIL_NOTICE_DAILY_LIMIT: 10, RESEND_API_KEY: "test", RESEND_WEBHOOK_SECRET: `whsec_${Buffer.alloc(32, 9).toString("base64")}`, EMAIL_MIN_SEND_INTERVAL_MS: 1000 };
beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers(); env.mockReturnValue(config); });
afterEach(() => vi.useRealTimers());
describe("Bounded operational worker", () => {
  it("does no work when dispatch is disabled", async () => { env.mockReturnValue({ ...config, EMAIL_DISPATCH_MODE: "disabled" }); expect(await runEmailWorker()).toMatchObject({ skipped: true, checked: 0 }); expect(rpc).not.toHaveBeenCalled(); });
  it("uses database ordering and never retries an unknown outcome in this run", async () => {
    rpc.mockResolvedValue({ data: ["first", "second"], error: null });
    dispatch.mockResolvedValueOnce({ sent: false, unknown: true }).mockResolvedValueOnce({ sent: true });
    const work = runEmailWorker(); await vi.runAllTimersAsync();
    expect(await work).toMatchObject({ checked: 2, accepted: 1, unknown: 1 });
    expect(dispatch.mock.calls.map((call) => call[0])).toEqual(["first", "second"]);
  });
  it("processes no more than eight authorized IDs", async () => {
    dispatch.mockResolvedValue({ sent: false, skipped: true });
    const work = runEmailWorker({ ids: Array.from({ length: 20 }, (_, index) => `id-${index}`) }); await vi.runAllTimersAsync();
    expect(await work).toMatchObject({ checked: 8, deferred: 8 }); expect(dispatch).toHaveBeenCalledTimes(8);
  });
  it("refuses malformed queue responses", async () => {
    rpc.mockResolvedValue({ data: [{ id: "wrong-shape" }], error: null });
    await expect(runEmailWorker()).rejects.toThrow("EMAIL_QUEUE_UNAVAILABLE"); expect(dispatch).not.toHaveBeenCalled();
  });
});
