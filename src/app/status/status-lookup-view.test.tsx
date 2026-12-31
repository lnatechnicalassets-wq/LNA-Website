import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PublicLoadingProvider } from "@/components/public/public-loading-controller";
import { StatusLookupView } from "./status-lookup-view";
import { recoveryNotice } from "@/lib/enrollment/recovery";
let query = new URLSearchParams();
vi.mock("next/navigation", () => ({ useSearchParams: () => query, usePathname: () => "/status" }));
const fetchMock = vi.fn();
beforeEach(() => {
  query = new URLSearchParams();
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", window.location.pathname);
});

function view(enabled = false) {
  return render(
    <PublicLoadingProvider message="Loading" slowMessage="Still processing">
      <StatusLookupView enabled={enabled} />
    </PublicLoadingProvider>
  );
}

describe("Find My Application", () => {
  it("shows branded loading for a slow request and releases it on failure", async () => {
    let reject!: (reason: Error) => void;
    fetchMock.mockReturnValue(
      new Promise((_, fail) => {
        reject = fail;
      })
    );
    view(true);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "student@example.invalid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send secure link" }));
    await screen.findByText(/Sending your secure link/);
    await act(async () => {
      reject(new Error("Network unavailable"));
    });
    expect(screen.getByRole("alert").textContent).toContain("Network unavailable");
    expect(screen.queryByText(/Sending your secure link/)).toBeNull();
  });
  it("does not expose lookup when disabled", () => {
    view();
    expect(screen.getByText(/status lookup is currently unavailable/i)).toBeDefined();
    expect(screen.queryByRole("button", { name: "Send secure link" })).toBeNull();
  });
  it("allows email-only requests without revealing whether a record exists", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, message: recoveryNotice }),
    });
    view(true);
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "student@example.invalid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send secure link" }));
    await waitFor(() => expect(screen.getByText(recoveryNotice)).toBeDefined());
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      action: "request",
      email: "student@example.invalid",
      reference: "",
    });
  });
  it("prefills optional application reference from confirmation links", () => {
    query = new URLSearchParams({ ref: "LNA-ABCD-0001" });
    view(true);
    expect((screen.getByLabelText("LNA Application ID (optional)") as HTMLInputElement).value).toBe(
      "LNA-ABCD-0001"
    );
  });
  it("does not redeem automatically on email link scanners and shows minimal details on explicit click", async () => {
    window.history.replaceState(null, "", `#recovery=${"a".repeat(64)}`);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        applications: [
          {
            reference: "LNA-ABCD-0001",
            course: "MTO Readiness",
            batch: "Batch 1",
            status: "confirmed",
            paymentStatus: "verified",
            fullName: "Do not display",
          },
        ],
      }),
    });
    view(true);
    const button = await screen.findByRole("button", { name: "View application status" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
    fireEvent.click(button);
    await screen.findByText("Enrollment confirmed");
    expect(screen.getByText("Payment verified")).toBeDefined();
    expect(screen.queryByText("Do not display")).toBeNull();
  });

  it("renders booking financial obligation, multi-collection receipts, pending verification, and Pay remaining balance CTA", async () => {
    window.history.replaceState(null, "", `#recovery=${"b".repeat(64)}`);
    const navigateSpy = vi.fn();
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          applications: [
            {
              reference: "LNA-BOOK-0001",
              course: "MTO Readiness",
              batch: "Batch 1",
              status: "confirmed",
              paymentStatus: "booking_confirmed",
              collectionReceipts: [
                {
                  collectionId: "11111111-1111-4111-8111-111111111111",
                  receiptNumber: "LNA-R-BOOK-0001",
                  collectionKind: "booking",
                  collectedPoisha: "100000",
                  collectedAt: "2027-01-03T10:00:00+06:00",
                  receiptToken: "collection-token-1",
                },
              ],
              financialObligation: {
                paymentOption: "booking",
                pricingTier: "early_bird",
                financialStatus: "booking_confirmed",
                agreedTotalFeePoisha: "750000",
                verifiedPaidPoisha: "100000",
                adjustedPoisha: "0",
                outstandingPoisha: "650000",
                agreedBalanceDueAt: null,
                canPayBalance: true,
                hasUnresolvedAttempt: true,
                balancePaymentToken: "balance-token-1",
                pendingVerifyToken: "pending-token-1",
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          outcome: "pending",
          message: "Previous payment is still awaiting confirmation from bKash.",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          applicationReference: "LNA-BOOK-0001",
          checkoutUrl: "/checkout/bkash-balance",
          amountPoisha: 650000,
          outcomeToken: "outcome-token-2",
        }),
      });

    render(
      <PublicLoadingProvider message="Loading" slowMessage="Still processing">
        <StatusLookupView
          enabled
          receiptBranding={{
            name: "Lead Nation Academy",
            email: "info@lnabd.org",
            phone: "01700000000",
            logo: "/images/brand/logo-crest.png",
          }}
          onNavigate={navigateSpy}
        />
      </PublicLoadingProvider>
    );

    fireEvent.click(await screen.findByRole("button", { name: "View application status" }));
    await screen.findByText("Booking confirmed · balance remaining");
    expect(screen.getByText(/7,500/)).toBeDefined();
    expect(screen.getAllByText(/1,000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/6,500/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/To be confirmed/)).toBeDefined();
    expect(screen.getByText("LNA-R-BOOK-0001")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Check payment status" }));
    await screen.findByText("Previous payment is still awaiting confirmation from bKash.");

    fireEvent.click(screen.getByRole("button", { name: /Pay remaining balance/i }));
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith("/checkout/bkash-balance"));
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      balancePaymentToken: "balance-token-1",
      expectedOutstandingPoisha: 650000,
    });
  });
});
