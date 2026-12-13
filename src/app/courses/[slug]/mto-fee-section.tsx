"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./mto-fee-section.module.css";

interface MtoFeeSectionProps {
  fee: string;
  originalFee?: string;
  hasDiscount: boolean;
  hasBatchFee: boolean;
  isFreeBatch: boolean;
  batchName?: string;
  batchNumber?: number;
  multipleBatches: boolean;
  statusLabel: string;
  canEnroll: boolean;
  schedule: string;
  venue: string;
  dates?: string;
  remainingSeats?: number;
  hasCapacity: boolean;
}

export function MtoFeeSection({
  fee,
  originalFee,
  hasDiscount,
  hasBatchFee,
  isFreeBatch,
  batchName,
  batchNumber,
  multipleBatches,
  statusLabel,
  canEnroll,
  schedule,
  venue,
  dates,
  remainingSeats,
  hasCapacity,
}: MtoFeeSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (
      !el ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setEntered(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setEntered(true);
        observer.disconnect();
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rows: Array<{ label: string; value: string }> = [
    { label: "Enrollment status", value: statusLabel },
    {
      label: "Batch",
      value: multipleBatches
        ? "Multiple open batches available"
        : batchName
          ? batchNumber
            ? `${batchName} (Batch ${batchNumber})`
            : batchName
          : "Batch schedule to be announced",
    },
    ...(dates ? [{ label: "Dates", value: dates }] : []),
    { label: "Schedule", value: schedule },
    { label: "Venue", value: venue || "Designated Executive Venue, Dhaka" },
    ...(canEnroll && !multipleBatches && hasCapacity && remainingSeats !== undefined
      ? [{ label: "Seat availability", value: `${remainingSeats} seats remaining` }]
      : []),
    {
      label: "Program delivery",
      value: "16 live 90-minute sessions, 2 industry visits, and final assessment center",
    },
    ...(hasBatchFee
      ? [
          {
            label: "Payment",
            value: isFreeBatch ? "No tuition fee" : "Direct bKash payment (BDT)",
          },
        ]
      : []),
  ];

  return (
    <section
      ref={sectionRef}
      id="course-fee"
      className={styles.section}
      data-entered={entered}
      aria-labelledby="mto-fee-title"
      data-testid="mto-fee-section"
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Course Fee &amp; Enrollment</p>
          <h2 id="mto-fee-title" className={styles.title}>
            Transparent tuition and batch terms.
          </h2>
        </header>

        <div className={styles.priceBlock}>
          {hasDiscount && originalFee && (
            <span className={styles.originalFee}>
              <span className="sr-only">Original fee: </span>
              {originalFee}
            </span>
          )}
          <p className={styles.payableFee} data-testid="mto-fee-payable">
            {fee}
          </p>
          {hasDiscount && batchName && (
            <p className={styles.discountNote}>Batch discount applied ({batchName})</p>
          )}
        </div>

        <dl className={styles.rows}>
          {rows.map((row) => (
            <div key={row.label} className={styles.row}>
              <dt className={styles.rowLabel}>{row.label}</dt>
              <dd className={styles.rowValue}>{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.actions}>
          {hasBatchFee ? (
            <a href="#course-enroll" className={styles.textLink}>
              <span>{canEnroll ? "Proceed to enrollment" : "View enrollment status"}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          ) : (
            <Link href="/#courses" className={styles.textLink}>
              <span>Explore other programs</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
