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
    delete document.documentElement.dataset.lnaOpeningReveal;
    delete document.documentElement.dataset.lnaOpening;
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

  it("starts the hero build while the curtain is opening", () => {
    vi.useFakeTimers();
    const reveal = vi.fn();
    window.addEventListener("lna:opening-reveal", reveal);
    render(<BrandLoading {...props} />);

    act(() => vi.advanceTimersByTime(1119));
    expect(reveal).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(reveal).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toBeDefined();
    act(() => vi.advanceTimersByTime(880));
    expect(screen.queryByRole("status")).toBeNull();
    window.removeEventListener("lna:opening-reveal", reveal);
  });

  it("dismisses immediately with reduced motion", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<BrandLoading {...props} />);
    act(() => vi.advanceTimersByTime(0));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("holds the branded curtain until a streamed destination reports its position", () => {
    vi.useFakeTimers();
    render(<BrandLoading {...props} />);
    act(() => vi.advanceTimersByTime(2000));
    act(() => window.dispatchEvent(new Event("lna:section-navigation-start")));
    expect(screen.getByRole("status")).toBeDefined();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("status")).toBeDefined();
    act(() => window.dispatchEvent(new Event("lna:section-ready")));
    act(() => vi.advanceTimersByTime(700));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
