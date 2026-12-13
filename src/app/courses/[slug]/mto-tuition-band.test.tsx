import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MtoTuitionBand } from "./mto-tuition-band";

afterEach(cleanup);

const base = {
  fee: "BDT 7,500",
  hasDiscount: false,
  hasBatchFee: true,
  isFreeBatch: false,
  batchName: "MTO Readiness Batch 1",
  batchNumber: 1,
  multipleBatches: false,
  statusLabel: "Open for enrollment",
  canEnroll: true,
  schedule: "16 sessions · 90 minutes",
  dates: "Dates to be announced",
  remainingSeats: 12,
  hasCapacity: true,
  enrollmentHref: "/enroll?course=mto-readiness&batch=batch-1",
  unavailableTitle: "Enrollment Closed",
  unavailableDescription: "This batch is not currently accepting applications.",
};

describe("MTO tuition band", () => {
  it("uses the existing fee and enrollment destination when applications are open", () => {
    render(<MtoTuitionBand {...base} />);
    expect(screen.getByTestId("mto-tuition-fee").textContent).toBe("BDT 7,500");
    expect(screen.getByRole("link", { name: /Confirm your seat/ }).getAttribute("href")).toBe(base.enrollmentHref);
    expect(screen.getByText("MTO Readiness Batch 1")).toBeTruthy();
  });

  it("does not offer an enrollment link for a closed batch", () => {
    render(<MtoTuitionBand {...base} canEnroll={false} statusLabel="Enrollment closed" />);
    expect(screen.queryByRole("link", { name: /Confirm your seat/ })).toBeNull();
    expect(screen.getByText("Enrollment Closed")).toBeTruthy();
  });
});
