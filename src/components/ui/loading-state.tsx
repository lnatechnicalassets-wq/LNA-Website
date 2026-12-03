import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { loadingContent } from "@/lib/content/loading";
import { cn } from "@/lib/utils";
import styles from "./loading-state.module.css";

const regions = [styles.crest, styles.lead, styles.academy, styles.detail];

export function LoadingIndicator({
  size = "inline",
  className,
  priority = false,
  logo = loadingContent.logo,
}: {
  size?: "inline" | "section" | "screen";
  className?: string;
  priority?: boolean;
  logo?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-lna-loading-art
      className={cn(styles.logo, styles[size], className)}
      style={{ "--loading-logo": `url("${logo}")` } as CSSProperties}
    >
      <Image src={logo} alt="" width={406} height={425} unoptimized priority={priority} />
      {regions.map((region) => (
        <span key={region} className={cn(styles.region, region)} />
      ))}
    </span>
  );
}

export function LoadingState({
  message,
  children,
  className,
  detail,
}: {
  message: string;
  detail?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  if (children) {
    return (
      <div className={cn(styles.regionState, className)} data-pending-section>
        <span role="status" className="sr-only">
          {message}
        </span>
        <div aria-hidden="true">{children}</div>
        <LoadingIndicator size="section" className={styles.sectionMark} />
      </div>
    );
  }

  return (
    <div className={cn(styles.routeState, className)}>
      <div role="status" className={styles.routeMark}>
        <LoadingIndicator size="screen" />
        {detail ? (
          <div className={styles.statusText}>
            {message}
            {detail}
          </div>
        ) : (
          <span className="sr-only">{message}</span>
        )}
      </div>
    </div>
  );
}
