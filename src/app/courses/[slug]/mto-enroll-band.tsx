"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./mto-enroll-band.module.css";

interface MtoEnrollBandProps {
  canEnroll: boolean;
  enrollmentHref: string;
  enrollmentLabel: string;
  unavailableTitle: string;
  unavailableDescription: string;
  submissionEnabled: boolean;
}

export function MtoEnrollBand({
  canEnroll,
  enrollmentHref,
  enrollmentLabel,
  unavailableTitle,
  unavailableDescription,
  submissionEnabled,
}: MtoEnrollBandProps) {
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

  return (
    <section
      ref={sectionRef}
      id="course-enroll"
      className={styles.band}
      data-entered={entered}
      aria-labelledby="mto-enroll-title"
      data-testid="mto-enroll-band"
    >
      <div className={`lna-home-rail ${styles.inner}`}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Enroll Now</p>
          <h2 id="mto-enroll-title" className={styles.title}>
            Prepare for your next role with structured practice.
          </h2>
          <p className={styles.description}>
            Join the MTO Readiness Program in Dhaka to build analytical, case, and interview
            readiness with senior industry mentors.
          </p>
        </div>

        <div className={styles.actionArea} data-testid="mto-enroll-action">
          {canEnroll ? (
            <Link href={enrollmentHref} className={styles.enrollButton}>
              <span>{enrollmentLabel}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <div className={styles.unavailableBox} role="status">
              <p className={styles.unavailableTitle}>{unavailableTitle}</p>
              <p className={styles.unavailableDescription}>{unavailableDescription}</p>
              <Link
                href={!submissionEnabled ? "/status" : "/#courses"}
                className={styles.unavailableLink}
              >
                <span>{!submissionEnabled ? "Check application status" : "Explore programs"}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
