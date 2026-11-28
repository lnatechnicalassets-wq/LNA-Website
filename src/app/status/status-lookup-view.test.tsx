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
    <PublicLoadingProvider name="LNA" logo="/images/brand/logo.png" message="Loading">
      <StatusLookupView enabled={enabled} />
    </PublicLoadingProvider>
  );
}

describe("Find My Application", () => {
  it("shows branded loading for a slow request and releases it on failure", async () => {
    let reject!: (reason: Error) => void;
    fetchMock.mockReturnValue(new Promise((_, fail) => { reject = fail; }));
    view(true);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "student@example.invalid" } });
    fireEvent.click(screen.getByRole("button", { name: "Send secure link" }));
    await screen.findByText(/Sending your secure link/);
    await act(async () => { reject(new Error("Network unavailable")); });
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
});
