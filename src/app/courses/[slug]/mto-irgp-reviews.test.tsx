import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Review } from "@/lib/content";
import { MtoIrgpReviews } from "./mto-irgp-reviews";

afterEach(cleanup);

const verifiedIrgp: Review = {
  id: "verified-irgp",
  quote: "A verified account of the IRGP classroom experience.",
  author: "Approved learner",
  designation: "IRGP participant",
  company: "",
  batch: "Batch 1",
  program: "Industry Readiness Graduate Program (IRGP)",
  order: 1,
  isPlaceholder: false,
  provenance: {
    class: "A",
    verified: true,
    source: "Approved review fixture",
    verifiedBy: "Editorial team",
    verifiedOn: "2026-12-13",
  },
};

describe("MTO IRGP review section", () => {
  it("shows explicit preview disclosure and demo identity when reviews are not verified", () => {
    const { container } = render(<MtoIrgpReviews stories={[]} />);
    expect(screen.getByText(/Preview content/)).toBeTruthy();
    expect(screen.getAllByText("Demo learner 01")).toHaveLength(4);
    expect(container.querySelectorAll('[inert][aria-hidden="true"]')).toHaveLength(3);
    expect(screen.getByRole("heading", { name: "What our IRGP learners say." })).toBeTruthy();
  });

  it("uses approved IRGP content and excludes reviews from other programs", () => {
    render(
      <MtoIrgpReviews
        stories={[
          { ...verifiedIrgp, id: "other", program: "MTO Readiness Program", author: "Wrong course" },
          verifiedIrgp,
        ]}
      />
    );
    expect(screen.queryByText(/Preview content/)).toBeNull();
    expect(screen.getByText("Approved learner")).toBeTruthy();
    expect(screen.queryByText("Wrong course")).toBeNull();
  });

  it("offers an operable pause and resume control for continuous motion", () => {
    render(<MtoIrgpReviews stories={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause reviews" }));
    expect(screen.getByRole("button", { name: "Resume reviews" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Resume reviews" }));
    expect(screen.getByRole("button", { name: "Pause reviews" }).getAttribute("aria-pressed")).toBe("false");
  });
});
