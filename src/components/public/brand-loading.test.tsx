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
    vi.unstubAllGlobals();
    pathname = "/";
  });

  it.each(["/admin", "/admin/login", "/admin/enrollments", null])(
    "does not render the opening on %s",
    (route) => {
      pathname = route;
      render(<BrandLoading {...props} />);
      expect(screen.queryByRole("status")).toBeNull();
    }
  );

  it("removes the opening when entering an admin route", () => {
    const { rerender } = render(<BrandLoading {...props} />);
    expect(screen.getByRole("status")).toBeDefined();
    pathname = "/admin/account";
    rerender(<BrandLoading {...props} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows one logo for the two-second opening and does not replay on navigation", () => {
    vi.useFakeTimers();
    const { rerender } = render(<BrandLoading {...props} />);
    expect(screen.getByRole("status").querySelectorAll("img")).toHaveLength(1);

    act(() => vi.advanceTimersByTime(1999));
    expect(screen.getByRole("status")).toBeDefined();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).toBeNull();

    pathname = "/enroll";
    rerender(<BrandLoading {...props} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("dismisses immediately with reduced motion", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<BrandLoading {...props} />);
    act(() => vi.advanceTimersByTime(0));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
