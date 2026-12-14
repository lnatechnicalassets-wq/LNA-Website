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
  it("renders 5 preview cards in a continuous marquee with company logos and no preview notice", () => {
    const { container } = render(<MtoIrgpReviews stories={[]} />);
    expect(screen.queryByText(/Preview content/)).toBeNull();
    expect(screen.getAllByText("Tasnim Rahman").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByAltText("Grameenphone")).toBeTruthy();
    expect(container.querySelectorAll('[inert][aria-hidden="true"]')).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "The experience, in their words." })).toBeTruthy();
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

  it("pages through real records manually without automatic motion", () => {
    const stories = Array.from({ length: 4 }, (_, index) => ({
      ...verifiedIrgp, id: `approved-${index}`, author: `Approved learner ${index + 1}`,
    }));
    render(<MtoIrgpReviews stories={stories} />);
    expect(screen.getByText("Approved learner 1")).toBeTruthy();
    expect(screen.queryByText("Approved learner 4")).toBeNull();
    expect(screen.getByRole("button", { name: "Previous reviews" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next reviews" }));
    expect(screen.getByText("Approved learner 4")).toBeTruthy();
    expect(screen.queryByText("Approved learner 1")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("2 / 2");
    expect(screen.getByRole("button", { name: "Next reviews" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Previous reviews" }));
    expect(screen.getByText("Approved learner 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pause reviews" })).toBeNull();
  });
});
