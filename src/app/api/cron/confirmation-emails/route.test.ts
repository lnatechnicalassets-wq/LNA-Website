// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ env: vi.fn(), work: vi.fn() }));
vi.mock("@/server/env", () => ({ parseCurrentServerEnv: mocks.env }));
vi.mock("@/server/email/worker", () => ({ runEmailWorker: mocks.work }));
import { GET } from "./route";
const request = (token?: string) => new Request("https://www.lnabd.org/api/cron/confirmation-emails", { headers: token ? { authorization: token } : {} });
beforeEach(() => { vi.resetAllMocks(); mocks.env.mockReturnValue({ CRON_SECRET: "fixture-cron-secret-at-least-32-characters", EMAIL_DISPATCH_MODE: "live" }); mocks.work.mockResolvedValue({ checked: 1, accepted: 1, unknown: 0, failed: 0, deferred: 0, skipped: false }); });
describe("Authenticated scheduled email processing", () => {
  it("requires the exact bearer token", async () => { expect((await GET(request())).status).toBe(401); expect((await GET(request("Bearer wrong"))).status).toBe(401); expect(mocks.work).not.toHaveBeenCalled(); });
  it("fails closed when the scheduler secret is absent", async () => { mocks.env.mockReturnValue({ EMAIL_DISPATCH_MODE: "live" }); expect((await GET(request("Bearer fixture"))).status).toBe(401); expect(mocks.work).not.toHaveBeenCalled(); });
  it("does not dispatch while disabled or mocked", async () => { mocks.env.mockReturnValue({ CRON_SECRET: "fixture", EMAIL_DISPATCH_MODE: "disabled" }); const response = await GET(request("Bearer fixture")); expect(await response.json()).toMatchObject({ ok: true, skipped: true }); expect(mocks.work).not.toHaveBeenCalled(); });
  it("reports provider acceptance without claiming delivery", async () => { const response = await GET(request("Bearer fixture-cron-secret-at-least-32-characters")); expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toBe("no-store"); expect(await response.json()).toMatchObject({ ok: true, accepted: 1 }); expect(mocks.work).toHaveBeenCalledOnce(); });
  it("returns a retryable service error without leaking internal failures", async () => { mocks.work.mockRejectedValue(new Error("fixture-private-diagnostic")); const response = await GET(request("Bearer fixture-cron-secret-at-least-32-characters")); expect(response.status).toBe(503); expect(await response.json()).toEqual({ ok: false }); });
});
