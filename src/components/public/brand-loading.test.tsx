import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrandLoading } from "./brand-loading";

let pathname: string | null = "/";

vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const props = {
  name: "Lead Nation Academy",
  message: "Loading page",
  logo: "/images/brand/logo.png",
};

describe("BrandLoading", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    pathname = "/";
  });

  it.each(["/admin", "/admin/login", "/admin/enrollments", null])(
    "does not render branded loading on %s",
    (route) => {
      pathname = route;
      const { container } = render(<BrandLoading {...props} initial />);
      expect(container.querySelector("#lna-opening-screen")).toBeNull();
      expect(screen.queryByRole("status")).toBeNull();
      expect(container.querySelector("img")).toBeNull();
      cleanup();
      render(<BrandLoading {...props} />);
      expect(screen.queryByRole("status")).toBeNull();
    }
  );

  it("removes the branded loader when entering an admin route", () => {
    const { rerender } = render(<BrandLoading {...props} initial />);
    expect(screen.getByRole("status")).toBeDefined();
    pathname = "/admin/account";
    rerender(<BrandLoading {...props} initial />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps the route loader visible while the destination is pending", () => {
    render(<BrandLoading {...props} />);
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-busy")).toBe("true");
    expect(status.textContent).toContain("Lead Nation Academy. Loading page.");
    expect(status.querySelectorAll("img")).toHaveLength(2);
  });

  it("shows one opening beat, then dismisses independently of route loading", () => {
    vi.useFakeTimers();
    const { container } = render(<BrandLoading {...props} initial />);
    const opening = container.querySelector("#lna-opening-screen");
    expect(screen.getByRole("status")).toBeDefined();

    act(() => vi.advanceTimersByTime(480));
    expect(opening?.getAttribute("aria-hidden")).toBe("true");
    expect(opening?.getAttribute("aria-busy")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
