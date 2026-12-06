// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getHomeRepository } from "@/lib/content";
import { InternshipsSection } from "./internships-section";

afterEach(cleanup);

describe("InternshipsSection", () => {
  it("wraps from the first card to the last and back without disabling either arrow", async () => {
    const internships = await getHomeRepository().getInternships();
    render(<InternshipsSection internships={internships} />);

    const previous = screen.getByRole("button", { name: "Previous opportunities" });
    const next = screen.getByRole("button", { name: "Next opportunities" });
    const last = internships[internships.length - 1];

    fireEvent.click(previous);
    expect(screen.getByText(`${internships.length} / ${internships.length}`)).toBeDefined();
    expect(
      screen.getByRole("button", { name: new RegExp(`View details.*${last.companyName}`) })
    ).toBeDefined();

    fireEvent.click(next);
    expect(screen.getByText(`1 / ${internships.length}`)).toBeDefined();
    expect(
      screen.getByRole("button", {
        name: new RegExp(`View details.*${internships[0].companyName}`),
      })
    ).toBeDefined();
    expect(screen.getAllByRole("button", { name: /View details/ })).toHaveLength(1);
  });
});
