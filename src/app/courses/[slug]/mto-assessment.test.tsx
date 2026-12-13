import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MtoAssessment } from "./mto-assessment";

afterEach(cleanup);

describe("MTO assessment and certificate section", () => {
  it("shows the four assessment tasks in order and labels the certificate requirements as proposed", () => {
    render(<MtoAssessment />);

    const section = screen.getByTestId("mto-assessment");
    const tasks = within(section).getAllByRole("listitem").slice(0, 4);
    expect(tasks.map((task) => task.querySelector("h4")?.textContent)).toEqual([
      "Timed reasoning",
      "Group case",
      "Presentation",
      "Panel interview",
    ]);

    expect(within(section).getByText("16-week action plan")).toBeTruthy();
    expect(within(section).getByText("Proposed completion criteria")).toBeTruthy();
    expect(within(section).getByText("Attend 14 of 16 sessions")).toBeTruthy();
    expect(within(section).queryByText(/30-day action plan/i)).toBeNull();
  });
});
