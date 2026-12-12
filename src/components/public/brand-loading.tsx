"use client";

import { useEffect, useState } from "react";
import { LoadingIndicator } from "@/components/ui/loading-state";
import { usePathname } from "next/navigation";
import styles from "./brand-loading-reveal.module.css";

const OPENING_DURATION = 2000;
const HERO_REVEAL_DELAY = 1120;

export function BrandLoading({
  name,
  message,
  logo,
}: {
  name: string;
  message: string;
  logo: string;
}) {
  const pathname = usePathname();
  const [finished, setFinished] = useState(false);
  const [sectionArrival, setSectionArrival] = useState<"waiting" | "revealing" | null>(null);
  const publicEntry = Boolean(pathname && pathname !== "/admin" && !pathname.startsWith("/admin/"));

  useEffect(() => {
    const completeOpening = () => {
      document.documentElement.dataset.lnaOpening = "done";
      window.dispatchEvent(new CustomEvent("lna:opening-done"));
      setFinished(true);
    };

    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!publicEntry || motion?.matches) {
      const timeout = window.setTimeout(completeOpening, 0);
      return () => window.clearTimeout(timeout);
    }

    const reveal = window.setTimeout(() => {
      document.documentElement.dataset.lnaOpeningReveal = "started";
      window.dispatchEvent(new CustomEvent("lna:opening-reveal"));
    }, HERO_REVEAL_DELAY);
    const timeout = window.setTimeout(completeOpening, OPENING_DURATION);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(timeout);
    };
  }, [publicEntry]);

  useEffect(() => {
    let fallback: ReturnType<typeof setTimeout> | undefined;
    let reveal: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      clearTimeout(fallback);
      clearTimeout(reveal);
      setSectionArrival("waiting");
      // A failed navigation must never leave the visitor behind a curtain.
      fallback = setTimeout(() => {
        delete document.documentElement.dataset.lnaSectionArrival;
        window.dispatchEvent(new Event("lna:section-arrival-visible"));
        setSectionArrival(null);
      }, 12000);
    };
    const ready = () => {
      setSectionArrival((current) => (current === "waiting" ? "revealing" : current));
      clearTimeout(fallback);
      reveal = setTimeout(
        () => {
          delete document.documentElement.dataset.lnaSectionArrival;
          setSectionArrival(null);
          window.dispatchEvent(new Event("lna:section-arrival-visible"));
        },
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 700
      );
    };
    window.addEventListener("lna:section-navigation-start", start);
    window.addEventListener("lna:section-ready", ready);
    return () => {
      clearTimeout(fallback);
      clearTimeout(reveal);
      window.removeEventListener("lna:section-navigation-start", start);
      window.removeEventListener("lna:section-ready", ready);
    };
  }, []);

  if (!publicEntry || (finished && !sectionArrival)) return null;

  if (finished && sectionArrival) {
    return (
      <div
        className={`${styles.screen} ${styles.routeScreen} ${sectionArrival === "revealing" ? styles.routeReady : ""}`}
        role="status"
        aria-label={`${name}. ${message}.`}
      >
        <LoadingIndicator size="screen" className={styles.artwork} logo={logo} priority />
      </div>
    );
  }

  return (
    <div id="lna-opening-screen" className={styles.screen} role="status">
      <LoadingIndicator size="screen" className={styles.artwork} logo={logo} priority />
      <span className="sr-only">
        {name}. {message}.
      </span>
    </div>
  );
}
