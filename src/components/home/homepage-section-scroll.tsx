"use client";

import { useLayoutEffect } from "react";

export function homepageNavigationHref(href: string) {
  return href.startsWith("/#")
    ? `/?section=${encodeURIComponent(href.slice(2))}#${href.slice(2)}`
    : href;
}

export function beginHomepageSectionNavigation(
  href: string,
  event?: {
    button?: number;
    metaKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    defaultPrevented?: boolean;
  }
) {
  if (
    event &&
    (event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.defaultPrevented)
  )
    return;
  if (href.startsWith("/#") && window.location.pathname !== "/") {
    document.documentElement.dataset.lnaSectionArrival = href.slice(2);
    window.dispatchEvent(new Event("lna:section-navigation-start"));
  }
}

export function HomepageSectionScroll({ id }: { id: string }) {
  useLayoutEffect(() => {
    if (window.location.hash === `#${id}`) {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ behavior: "instant", block: "start" });
      // Wait until the streamed section has been laid out before opening the curtain.
      const frame = requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: "instant", block: "start" });
        window.dispatchEvent(new Event("lna:section-ready"));
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [id]);

  return null;
}
