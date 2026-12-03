"use client";

import { useEffect, useState } from "react";
import { LoadingIndicator } from "@/components/ui/loading-state";
import { usePathname } from "next/navigation";
import styles from "./brand-loading.module.css";

const OPENING_DURATION = 2000;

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
  const publicEntry = Boolean(pathname && pathname !== "/admin" && !pathname.startsWith("/admin/"));

  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!publicEntry || motion?.matches) {
      const timeout = window.setTimeout(() => setFinished(true), 0);
      return () => window.clearTimeout(timeout);
    }

    const timeout = window.setTimeout(() => setFinished(true), OPENING_DURATION);
    return () => window.clearTimeout(timeout);
  }, [publicEntry]);

  if (!publicEntry || finished) return null;

  return (
    <div id="lna-opening-screen" className={styles.screen} role="status">
      <LoadingIndicator size="screen" className={styles.artwork} logo={logo} priority />
      <span className="sr-only">
        {name}. {message}.
      </span>
    </div>
  );
}
