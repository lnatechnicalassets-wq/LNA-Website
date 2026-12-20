"use client";

import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { Internship } from "@/lib/content";
import { internshipMessage as t } from "@/lib/content/internship";
import { InternshipLogo } from "./internship-logo";
import styles from "./internships-section.module.css";

interface InternshipCardProps {
  internship: Internship;
  phase?: "enter" | "exit";
  onSelect: () => void;
}

export function InternshipCard({ internship, phase, onSelect }: InternshipCardProps) {
  const { companyName, companyLogo, roleTitle, shortDescription, workplace, schedule, duration } =
    internship;
  const allowanceText = internship.allowance?.displayText ?? t("allowanceOnRequest");
  return (
    <article
      className={styles.card}
      data-testid="internship-card"
      data-internship-id={internship.id}
      data-phase={phase}
    >
      <span className={styles.brandMat} aria-hidden="true" />
      <div className={styles.brand}>
        {companyLogo ? (
          <Image
            src={companyLogo}
            alt={companyName}
            width={220}
            height={76}
            className={styles.logo}
            draggable={false}
          />
        ) : (
          <InternshipLogo company={companyName} />
        )}
      </div>
      <div className={styles.identity}>
        <div className={styles.identityText}>
          <span className={styles.identityRule} />
          <h3>
            {roleTitle} {t("at")} {companyName}
          </h3>
          <p>{shortDescription}</p>
        </div>
      </div>
      <div className={styles.infoPanel}>
        <dl className={styles.allowance}>
          <dt>{t("allowance")}</dt>
          <dd>{allowanceText}</dd>
        </dl>
        <dl className={styles.facts}>
          <div>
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
          type="button"
          onClick={onSelect}
          className={styles.action}
          aria-label={t("details") + " — " + roleTitle + " " + t("at") + " " + companyName}
        >
          {t("details")} <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
