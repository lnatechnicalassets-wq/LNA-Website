import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EnrollmentLoading } from "./enrollment-loading";
import RouteLoading from "./loading";

describe("EnrollmentLoading", () => {
  afterEach(cleanup);

  it("shares one Rising Crest screen between the route and Suspense fallbacks", () => {
    expect(RouteLoading).toBe(EnrollmentLoading);
    const { container } = render(<RouteLoading />);

    expect(screen.getByRole("status").textContent).toContain("Loading enrollment");
    expect(container.querySelectorAll("[data-lna-loading-art] img")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
