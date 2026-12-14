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

  it("retains integer-poisha savings and real remaining seats with one compact projection row", () => {
    render(<MtoTuitionBand {...base} hasDiscount originalFee="BDT 12,500" baseFeePoisha={1250000} payablePoisha={750000} occupiedSeats={10} capacity={100} />);
    expect(screen.getByText("Save BDT 5,000 (40% off)")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.queryByText("10 seats filled or held")).toBeNull();
    expect(screen.getAllByTestId("mto-campaign-projection")).toHaveLength(1);
    expect(screen.queryByText(/confirmed registrations/i)).toBeNull();
  });

  it("does not invent occupancy or a percentage for missing capacity and fractional discounts", () => {
    render(<MtoTuitionBand {...base} hasCapacity={false} hasDiscount originalFee="BDT 10" baseFeePoisha={1000} payablePoisha={667} />);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByText("Save BDT 3.33")).toBeTruthy();
    expect(screen.queryByText(/% off/)).toBeNull();
  });

  it("retains batch selection and does not promise unconfirmed recordings", () => {
    render(<MtoTuitionBand {...base} multipleBatches enrollmentHref="#available-batches" />);
    expect(screen.getByRole("link", { name: /Choose your batch/i }).getAttribute("href")).toBe("#available-batches");
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByText(/Class recordings/i)).toBeNull();
  });

});
