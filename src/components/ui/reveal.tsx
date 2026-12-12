"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type HomeRevealVariant = "partners" | "courses" | "internships" | "contact";

export function Reveal({
  children,
  className,
  variant,
}: {
  children: ReactNode;
  className?: string;
  variant?: HomeRevealVariant;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (
      !element.current ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setEntered(true);
        observer.disconnect();
      },
      variant === "internships" || variant === "courses"
        ? { rootMargin: "0px 0px -24% 0px", threshold: 0.08 }
        : variant === "contact"
          ? { rootMargin: "0px 0px -12% 0px", threshold: 0.08 }
          : undefined
    );
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [variant]);

  return (
    <div
      ref={element}
      className={`lna-reveal ${className ?? ""}`}
      data-entered={entered}
      data-home-reveal={variant}
    >
      {children}
    </div>
  );
}
