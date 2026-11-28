"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import styles from "./brand-loading.module.css";

type BrandLoadingProps = {
  name: string;
  message: string;
  logo: string;
  initial?: boolean;
  slow?: boolean;
};

export function BrandLoading(props: BrandLoadingProps) {
  const pathname = usePathname();
  if (!pathname || pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return <PublicBrandLoading {...props} />;
}

function PublicBrandLoading({ name, message, logo, initial = false, slow = false }: BrandLoadingProps) {
  const [openingFinished, setOpeningFinished] = useState(false);

  useEffect(() => {
    if (!initial) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timeout = window.setTimeout(() => setOpeningFinished(true), reduceMotion ? 0 : 480);
    return () => window.clearTimeout(timeout);
  }, [initial]);

  const dismissed = initial && openingFinished;

  return (
    <div
      id={initial ? "lna-opening-screen" : undefined}
      className={`${styles.screen} ${dismissed ? styles.dismissed : ""}`}
      role={dismissed ? undefined : "status"}
      aria-busy={dismissed ? undefined : "true"}
      aria-hidden={dismissed ? "true" : undefined}
    >
      <div className={styles.logo} aria-hidden="true">
        <Image
          className={styles.ghost}
          src={logo}
          alt=""
          width={406}
          height={425}
          unoptimized
          priority={initial}
        />
        <Image
          className={styles.ink}
          src={logo}
          alt=""
          width={406}
          height={425}
          unoptimized
          priority={initial}
        />
      </div>
      {slow && (
        <p className={styles.slow}>Still processing. Please do not submit again.</p>
      )}
      <span className="sr-only">
        {name}. {message}.
      </span>
    </div>
  );
}
