"use client";

import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { Ref } from "react";
import type { Internship } from "@/lib/content";
import { internshipMessage as t } from "@/lib/content/internship";
import { InternshipLogo } from "./internship-logo";
import styles from "./internships-section.module.css";

interface InternshipCardProps {
  internship: Internship;
  position: number;
  focusable: boolean;
  actionRef?: Ref<HTMLButtonElement>;
  onSelect: () => void;
  onNavigate?: (direction: number) => void;
}

export function InternshipCard({
  internship,
  position,
  focusable,
  actionRef,
  onSelect,
  onNavigate,
}: InternshipCardProps) {
  const { companyName, companyLogo, roleTitle, shortDescription, workplace, schedule, duration } =
    internship;
  const allowanceText = internship.allowance?.displayText ?? t("allowanceOnRequest");
  const monthlyRate = /^(BDT\s+)([\d,]+(?:\s*[-–—]\s*[\d,]+)?)(\s*\/month)$/u.exec(allowanceText);

  return (
    <article
      className={styles.card}
      data-testid="internship-card"
      data-internship-id={internship.id}
    >
      <div className={styles.cardHeader}>
        <div className={styles.logoPlate}>
          {companyLogo ? (
            <Image
              src={companyLogo}
              alt=""
              width={180}
              height={60}
              className={styles.logo}
              draggable={false}
            />
          ) : (
            <InternshipLogo company={companyName} />
          )}
        </div>
        <span className={styles.illustration} aria-hidden="true">
          <span />
        </span>
        <span className={styles.cardNumber} aria-hidden="true">
          {String(position).padStart(2, "0")}
        </span>
      </div>
      <div className={styles.cardIntro}>
        <h3>
          {roleTitle} {t("at")} {companyName}
        </h3>
        <p>{shortDescription}</p>
      </div>
      <dl className={styles.allowance}>
        <dt>{t("allowance")}</dt>
        <dd>
          {monthlyRate ? (
            <>
              <span className={styles.allowanceUnit}>{monthlyRate[1]}</span>
              {monthlyRate[2]}
              <span className={styles.allowanceUnit}>{monthlyRate[3]}</span>
            </>
          ) : (
            allowanceText
          )}
        </dd>
      </dl>
      <dl className={styles.facts}>
        <div className={styles.workplace}>
          <dt>{t("workplace")}</dt>
          <dd>{workplace}</dd>
        </div>
        <div>
          <dt>{t("schedule")}</dt>
          <dd>{schedule}</dd>
        </div>
        <div>
          <dt>{t("duration")}</dt>
          <dd>{duration}</dd>
        </div>
      </dl>
      <button
        ref={actionRef}
        type="button"
        tabIndex={focusable ? 0 : -1}
        onClick={onSelect}
        onKeyDown={(event) => {
          if (!onNavigate || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
          event.preventDefault();
          onNavigate(event.key === "ArrowLeft" ? -1 : 1);
          requestAnimationFrame(() => {
            if (actionRef && typeof actionRef !== "function") {
              actionRef.current?.focus({ preventScroll: true });
            }
          });
        }}
        className={styles.action}
        aria-label={`${t("details")} — ${roleTitle} ${t("at")} ${companyName}`}
      >
        {t("details")}
        <ArrowRight aria-hidden="true" />
      </button>
    </article>
  );
}
