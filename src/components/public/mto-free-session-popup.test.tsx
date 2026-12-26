import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  mtoFreeSessionPopupConfig,
  resetPopupInMemoryFallbackForTests,
  type MtoFreeSessionPopupConfig,
} from "@/lib/content/mto-free-session-popup";
import { MtoFreeSessionPopupController } from "./mto-free-session-popup-controller";

let mockPathname: string | null = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

const activeNowMs = Date.parse("2026-12-26T12:00:00+06:00");

describe("MtoFreeSessionPopupController", () => {
  beforeEach(() => {
    mockPathname = "/";
    window.sessionStorage.clear();
    resetPopupInMemoryFallbackForTests();
    delete document.documentElement.dataset.lnaOpening;
    vi.spyOn(Date, "now").mockReturnValue(activeNowMs);
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    resetPopupInMemoryFallbackForTests();
    delete document.documentElement.dataset.lnaOpening;
    vi.restoreAllMocks();
  });

  it("waits for active opening loader, opens once on completion, and marks sessionStorage", () => {
    render(<MtoFreeSessionPopupController />);

    // Does not render underneath active loader
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.sessionStorage.getItem(mtoFreeSessionPopupConfig.storageKey)).toBeNull();

    act(() => {
      document.documentElement.dataset.lnaOpening = "done";
      window.dispatchEvent(new CustomEvent("lna:opening-done"));
    });

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeDefined();
    expect(dialog.getAttribute("aria-labelledby")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Lead Nation Academy" }).getAttribute("src")).toContain(
      "logo.png"
    );
    expect(screen.getByText("ফ্রি লাইভ সেশন")).toBeDefined();
    expect(screen.getByText("৩০ ডিসেম্বর ২০২৬")).toBeDefined();
    expect(screen.getByText("Anubhab Rahman")).toBeDefined();
    expect(screen.getByText("Mir Hasib Mahmud")).toBeDefined();

    // Shown state is recorded immediately upon becoming visible
    expect(window.sessionStorage.getItem(mtoFreeSessionPopupConfig.storageKey)).toBe("1");
  });

  it("opens cleanly when the loader has already finished before initialization", () => {
    document.documentElement.dataset.lnaOpening = "done";
    mockPathname = "/courses/mto-readiness";

    render(<MtoFreeSessionPopupController />);
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(window.sessionStorage.getItem(mtoFreeSessionPopupConfig.storageKey)).toBe("1");
  });

  it("does not reopen across route navigation or a simulated full page refresh", () => {
    document.documentElement.dataset.lnaOpening = "done";
    const { rerender, unmount } = render(<MtoFreeSessionPopupController />);
    expect(screen.getByRole("dialog")).toBeDefined();

    // Dismiss with red close button
    fireEvent.click(screen.getByRole("button", { name: "Close free session announcement" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    // Client-side navigation to other pages
    mockPathname = "/courses/mto-readiness";
    rerender(<MtoFreeSessionPopupController />);
    expect(screen.queryByRole("dialog")).toBeNull();

    mockPathname = "/about";
    rerender(<MtoFreeSessionPopupController />);
    expect(screen.queryByRole("dialog")).toBeNull();

    // Simulate full refresh (fresh mount with existing sessionStorage)
    unmount();
    mockPathname = "/enroll";
    render(<MtoFreeSessionPopupController />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("supports Escape dismissal and preserves shown state", () => {
    document.documentElement.dataset.lnaOpening = "done";
    render(<MtoFreeSessionPopupController />);
    const dialog = screen.getByRole("dialog");

    fireEvent.keyDown(dialog, { key: "Escape", code: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.sessionStorage.getItem(mtoFreeSessionPopupConfig.storageKey)).toBe("1");
  });

  it("connects the verified WhatsApp group invite link cleanly and still disables safely if unset", () => {
    document.documentElement.dataset.lnaOpening = "done";
    const { unmount } = render(<MtoFreeSessionPopupController />);

    const whatsappLink = screen.getByRole("link", { name: /Join WhatsApp Group/i });
    expect(whatsappLink.getAttribute("href")).toBe(
      "https://chat.whatsapp.com/KnDvgHO8u2CLWgYrnj7axC?s=sh&p=a&iam=2"
    );
    expect(whatsappLink.getAttribute("target")).toBe("_blank");
    expect(whatsappLink.getAttribute("rel")).toBe("noopener noreferrer");

    fireEvent.click(whatsappLink);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.sessionStorage.getItem(mtoFreeSessionPopupConfig.storageKey)).toBe("1");

    unmount();
    window.sessionStorage.clear();
    resetPopupInMemoryFallbackForTests();

    const unconfigured: MtoFreeSessionPopupConfig = {
      ...mtoFreeSessionPopupConfig,
      whatsappGroupUrl: null,
    };

    render(<MtoFreeSessionPopupController config={unconfigured} />);
    const disabledBtn = screen.getByRole("button", {
      name: /Join WhatsApp Group/i,
    }) as HTMLButtonElement;
    expect(disabledBtn.disabled).toBe(true);
    expect(screen.getByText(mtoFreeSessionPopupConfig.whatsappPendingNote)).toBeDefined();
  });

  it("navigates to MTO course page on secondary link click and preserves shown state", () => {
    document.documentElement.dataset.lnaOpening = "done";
    render(<MtoFreeSessionPopupController />);

    const courseLink = screen.getByRole("link", { name: /MTO প্রোগ্রাম দেখুন/i });
    expect(courseLink.getAttribute("href")).toBe("/courses/mto-readiness");

    courseLink.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(courseLink);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.sessionStorage.getItem(mtoFreeSessionPopupConfig.storageKey)).toBe("1");
  });

  it("never opens or renders popup assets when expired or disabled", () => {
    document.documentElement.dataset.lnaOpening = "done";

    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-31T00:00:00+06:00"));
    const { unmount } = render(<MtoFreeSessionPopupController />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelectorAll("img")).toHaveLength(0);
    unmount();

    vi.spyOn(Date, "now").mockReturnValue(activeNowMs);
    render(
      <MtoFreeSessionPopupController config={{ ...mtoFreeSessionPopupConfig, enabled: false }} />
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelectorAll("img")).toHaveLength(0);
  });

  it("skips admin routes and opens on first subsequent eligible public route", () => {
    document.documentElement.dataset.lnaOpening = "done";
    mockPathname = "/admin/enrollments";
    const { rerender } = render(<MtoFreeSessionPopupController />);
    expect(screen.queryByRole("dialog")).toBeNull();

    mockPathname = "/enroll";
    rerender(<MtoFreeSessionPopupController />);
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("prevents duplicate opens in Strict Mode and when sessionStorage throws", () => {
    document.documentElement.dataset.lnaOpening = "done";
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Blocked");
    });

    const { rerender } = render(
      <React.StrictMode>
        <MtoFreeSessionPopupController />
      </React.StrictMode>
    );

    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Close free session announcement" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    // Navigating client-side stays dismissed via in-memory fallback
    mockPathname = "/news";
    rerender(
      <React.StrictMode>
        <MtoFreeSessionPopupController />
      </React.StrictMode>
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
