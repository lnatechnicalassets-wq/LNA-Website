import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireStaff } from "@/server/auth/require-staff";
import { createSupabaseAdminClient } from "@/server/supabase/clients";
import { saveBatchPricing } from "./batch-pricing-actions";

vi.mock("@/server/auth/require-staff", () => ({ requireStaff: vi.fn() }));
vi.mock("@/server/supabase/clients", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

const BATCH_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const STAFF = {
  userId: "33333333-3333-4333-8333-333333333333",
  role: "admin" as const,
  accountState: "active" as const,
  aal: "aal2" as const,
  email: "admin@example.invalid",
  fullName: "Admin User",
};
const rpc = vi.fn();

function pricingForm(overrides: Record<string, string> = {}) {
  const form = new FormData();
  const base: Record<string, string> = {
    regularFeeBdt: "12500",
    earlyBirdFeeBdt: "7500",
    earlyBirdStartsAt: "2026-12-01T00:00",
    earlyBirdEndsAt: "2027-01-05T23:59",
    bookingEnabled: "on",
    bookingAmountBdt: "1000",
    balanceDueAt: "2027-01-20T23:59",
    fullPaymentEnabled: "on",
    isAcceptingApplications: "true",
    changeReason: "Configure MTO Batch 1 early bird and booking deadline",
    ...overrides,
  };
  for (const [key, val] of Object.entries(base)) {
    if (val !== "__OMIT__") form.set(key, val);
  }
  return form;
}

describe("saveBatchPricing (Admin versioned pricing & security)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireStaff).mockResolvedValue(STAFF);
    vi.mocked(createSupabaseAdminClient).mockReturnValue({ rpc } as unknown as ReturnType<
      typeof createSupabaseAdminClient
    >);
    rpc.mockResolvedValue({ data: { ok: true, version_number: 2 }, error: null });
  });

  it("enforces requireStaff('catalog:edit') before touching pricing or DB", async () => {
    vi.mocked(requireStaff).mockRejectedValueOnce(new Error("FORBIDDEN"));
    await expect(saveBatchPricing({ batchId: BATCH_ID }, {}, pricingForm())).rejects.toThrow(
      "FORBIDDEN"
    );
    expect(requireStaff).toHaveBeenCalledWith("catalog:edit");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("blocks enabling Paid Booking on a live intake without balance_due_at", async () => {
    const res = await saveBatchPricing(
      { batchId: BATCH_ID },
      {},
      pricingForm({ balanceDueAt: "__OMIT__", isAcceptingApplications: "true" })
    );
    expect(res.fieldErrors?.balanceDueAt ?? res.message).toBeDefined();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects booking amount >= early-bird fee and malformed monetary values cleanly", async () => {
    const badBooking = await saveBatchPricing(
      { batchId: BATCH_ID },
      {},
      pricingForm({ bookingAmountBdt: "7500" })
    );
    expect(badBooking.message).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();

    const badMoney = await saveBatchPricing(
      { batchId: BATCH_ID },
      {},
      pricingForm({ regularFeeBdt: "12500.123" })
    );
    expect(badMoney.message).toContain("BDT");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("publishes versioned integer poisha with Dhaka +06:00 offsets and installments disabled by default", async () => {
    await expect(saveBatchPricing({ batchId: BATCH_ID }, {}, pricingForm())).rejects.toThrow(
      `REDIRECT:/admin/catalog/batches/${BATCH_ID}/edit?pricingSaved=1#batch-pricing`
    );

    expect(rpc).toHaveBeenCalledWith("publish_batch_pricing_version", {
      p_actor_id: STAFF.userId,
      p_batch_id: BATCH_ID,
      p_regular_fee_poisha: "1250000",
      p_early_bird_fee_poisha: "750000",
      p_early_bird_starts_at: "2026-12-01T00:00:00+06:00",
      p_early_bird_ends_at: "2027-01-05T23:59:00+06:00",
      p_booking_enabled: true,
      p_booking_amount_poisha: "100000",
      p_balance_due_at: "2027-01-20T23:59:00+06:00",
      p_full_payment_enabled: true,
      p_installments_enabled: false,
      p_early_bird_installment_poisha: null,
      p_regular_installment_poisha: null,
      p_installment_due_at: null,
      p_reason: "Configure MTO Batch 1 early bird and booking deadline",
      p_require_booking_deadline_if_live: true,
    });
  });

  it("surfaces BOOKING_DEADLINE_REQUIRED RPC guard errors cleanly without redirecting", async () => {
    rpc.mockResolvedValueOnce({
      data: { ok: false, code: "BOOKING_DEADLINE_REQUIRED" },
      error: null,
    });
    const res = await saveBatchPricing(
      { batchId: BATCH_ID },
      {},
      pricingForm({ balanceDueAt: "__OMIT__", isAcceptingApplications: "false" })
    );
    expect(res.message).toContain("remaining balance deadline");
  });
});
