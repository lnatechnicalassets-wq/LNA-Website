import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PartnersSection } from "./partners-section";
import type { Partner } from "@/lib/content";

const provenance = {
  class: "A" as const,
  verified: true,
  source: "Test verified partner fixture",
  verifiedBy: "Test",
  verifiedOn: "2026-12-11",
};
const partners: Partner[] = [
  {
    id: "partner-btrc",
    name: "BTRC",
    sector: "Regulatory",
    isPlaceholder: false,
    order: 1,
    provenance,
  },
  {
    id: "partner-sheba",
    name: "Sheba",
    sector: "Technology",
    isPlaceholder: false,
    order: 2,
    provenance,
  },
  {
    id: "partner-ictd",
    name: "ICT Division",
    sector: "Public",
    isPlaceholder: false,
    order: 3,
    provenance,
  },
  {
    id: "partner-ecourier",
    name: "eCourier",
    sector: "Logistics",
    isPlaceholder: false,
    order: 4,
    provenance,
  },
  {
    id: "partner-triptakerz",
    name: "Trip Takerz",
    sector: "Travel",
    isPlaceholder: false,
    order: 5,
    provenance,
  },
];

describe("PartnersSection", () => {
  it("shows each verified partner exactly once and has no motion controls", () => {
    render(<PartnersSection partners={partners} />);
    expect(screen.getByRole("heading", { level: 2, name: "Our Partners" })).toBeDefined();
    expect(screen.getAllByRole("img")).toHaveLength(5);
    expect(screen.getByRole("img", { name: "BTRC" })).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("omits placeholders and excluded organizations", () => {
    render(
      <PartnersSection
        partners={[
          ...partners,
          { ...partners[0], id: "partner-demo", name: "Demo", isPlaceholder: true },
          { ...partners[0], id: "partner-goyara", name: "Goyara" },
        ]}
      />
    );
    expect(screen.queryByText("Demo")).toBeNull();
    expect(screen.queryByText("Goyara")).toBeNull();
  });

  it("hides an empty section", () => {
    const { container } = render(<PartnersSection partners={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
