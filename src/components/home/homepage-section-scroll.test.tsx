// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  beginHomepageSectionNavigation,
  homepageNavigationHref,
  HomepageSectionScroll,
} from "./homepage-section-scroll";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.lnaSectionArrival;
  window.history.replaceState(null, "", "/");
});

describe("homepage section arrival", () => {
  it("marks cross-page intent and maps each section to its streamed route", () => {
    window.history.replaceState(null, "", "/about");
    const started = vi.fn();
    window.addEventListener("lna:section-navigation-start", started);
    beginHomepageSectionNavigation("/#contact");
    expect(started).toHaveBeenCalledOnce();
    expect(document.documentElement.dataset.lnaSectionArrival).toBe("contact");
    expect(homepageNavigationHref("/#contact")).toBe("/?section=contact#contact");
    delete document.documentElement.dataset.lnaSectionArrival;
    beginHomepageSectionNavigation("/#courses", { button: 0, ctrlKey: true });
    expect(document.documentElement.dataset.lnaSectionArrival).toBeUndefined();
    window.removeEventListener("lna:section-navigation-start", started);
  });

  it("does not reveal the destination until the real section is positioned", () => {
    window.history.replaceState(null, "", "/?section=courses#courses");
    const section = document.createElement("section");
    section.id = "courses";
    const scroll = vi.fn();
    section.scrollIntoView = scroll;
    document.body.append(section);
    let frame: FrameRequestCallback | undefined;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frame = callback;
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const ready = vi.fn();
    window.addEventListener("lna:section-ready", ready);
    try {
      render(<HomepageSectionScroll id="courses" />);
      expect(scroll).toHaveBeenCalledOnce();
      expect(ready).not.toHaveBeenCalled();
      act(() => frame?.(0));
      expect(scroll).toHaveBeenCalledTimes(2);
      expect(ready).toHaveBeenCalledOnce();
    } finally {
      section.remove();
      window.removeEventListener("lna:section-ready", ready);
    }
  });
});
