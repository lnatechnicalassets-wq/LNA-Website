// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const { requireStaff, rpc, worker } = vi.hoisted(() => ({ requireStaff: vi.fn(), rpc: vi.fn(), worker: vi.fn() }));
vi.mock("@/server/auth/require-staff", () => ({ requireStaff }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));
vi.mock("@/server/email/worker", () => ({ runEmailWorker: worker }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { manageEmail, processEmailQueue } from "./actions";
const id = "e3200000-0000-4000-8000-000000000001";
function form(operation: string) { const value = new FormData(); value.set("id", id); value.set("revision", "2026-11-29T00:00:00Z"); value.set("operation", operation); return value; }
beforeEach(() => { vi.resetAllMocks(); requireStaff.mockResolvedValue({ userId: id }); rpc.mockResolvedValue({ data: { status: "ok", id }, error: null }); worker.mockResolvedValue({ accepted: 0, unknown: 0, checked: 0, skipped: true }); });
describe("Email queue authorization and review", () => {
  it("checks permissions before processing an action", async () => { requireStaff.mockRejectedValue(new Error("forbidden")); await expect(manageEmail({}, form("send_pending"))).rejects.toThrow("forbidden"); expect(rpc).not.toHaveBeenCalled(); });
  it("refuses a resend without a note and acknowledgement", async () => { await manageEmail({}, form("resend")); expect(rpc).not.toHaveBeenCalled(); expect(worker).not.toHaveBeenCalled(); });
  it("passes the authoritative actor and current revision to the database", async () => {
    await manageEmail({}, form("retry")); expect(requireStaff).toHaveBeenCalledWith("email:retry");
    expect(rpc).toHaveBeenCalledWith("manage_staff_email", expect.objectContaining({ p_actor: id, p_revision: "2026-11-29T00:00:00Z", p_operation: "retry" }));
  });
  it("does not dispatch a stale record", async () => { rpc.mockResolvedValue({ data: { status: "stale" }, error: null }); expect((await manageEmail({}, form("retry"))).message).toContain("Reload"); expect(worker).not.toHaveBeenCalled(); });
  it("records review without resending", async () => { const input = form("review"); input.set("confirmed", "yes"); input.set("reason", "Provider evidence reviewed; outcome remains unknown."); expect((await manageEmail({}, input)).message).toContain("No email was resent"); expect(worker).not.toHaveBeenCalled(); });
  it("uses bounded database selection for Retry Failed", async () => { rpc.mockResolvedValue({ data: [id], error: null }); await processEmailQueue({}, form("retry_failed")); expect(rpc).toHaveBeenCalledWith("select_staff_email_work", { p_actor: id, p_operation: "retry_failed" }); expect(worker).toHaveBeenCalledWith(expect.objectContaining({ ids: [id] })); });
});
