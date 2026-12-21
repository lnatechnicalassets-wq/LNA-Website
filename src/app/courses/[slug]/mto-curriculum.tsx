"use client";

import { useEffect, useId, useState } from "react";
import {
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Landmark,
  MailCheck,
  Mic,
  TrendingUp,
} from "lucide-react";
import { mtoCurriculumCopy as copy } from "@/lib/content/course-curriculum";
import type { CourseCurriculumConfig } from "@/lib/courses/course-definition";
import styles from "./mto-curriculum.module.css";

function ExcelMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="2" y="3" width="20" height="18" rx="3" fill="#107C41" />
      <path d="M13 3h6a3 3 0 0 1 3 3v3h-9V3Z" fill="#33C481" />
      <path d="M13 9h9v6h-9V9Z" fill="#21A366" />
      <path d="M13 15h9v3a3 3 0 0 1-3 3h-6v-6Z" fill="#185C37" />
      <rect x="2" y="6" width="11" height="12" rx="2" fill="#107C41" />
      <path
        d="m5.2 9 2.3 3-2.3 3h1.6l1.5-2.1L9.8 15h1.6L9.1 12l2.3-3H9.8L8.3 11.1 6.8 9H5.2Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function WeekSemanticIcon({ week }: { week: number }) {
  switch (week) {
    case 1:
      return <FileText size={16} strokeWidth={2} aria-hidden="true" />;
    case 2:
      return <TrendingUp size={16} strokeWidth={2} aria-hidden="true" />;
    case 3:
      return <MailCheck size={16} strokeWidth={2} aria-hidden="true" />;
    case 5:
      return <ExcelMark />;
    case 6:
      return <Mic size={16} strokeWidth={2} aria-hidden="true" />;
    case 7:
      return <ClipboardCheck size={16} strokeWidth={2} aria-hidden="true" />;
    default:
      return <FileText size={16} strokeWidth={2} aria-hidden="true" />;
  }
}

export function MtoCurriculum({ config }: { config?: CourseCurriculumConfig }) {
  const activeCopy = config ?? copy;
  const instanceId = useId();
  const [compact, setCompact] = useState(false);
  const [expandedParts, setExpandedParts] = useState<number[]>([0, 1]);
  const [expandedWeeks, setExpandedWeeks] = useState<number[]>([]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 760px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);

  const togglePart = (index: number) => {
    setExpandedParts((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index]
    );
  };
  const toggleWeek = (week: number) => {
    setExpandedWeeks((current) =>
      current.includes(week) ? current.filter((item) => item !== week) : [...current, week]
    );
  };

  return (
    <section
      id="course-curriculum"
      className={styles.section}
      aria-labelledby="mto-curriculum-title"
      data-testid="mto-curriculum"
      data-compact={compact}
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.heading}>
        <p className={styles.eyebrow}>{activeCopy.eyebrow}</p>
        <h2 id="mto-curriculum-title">
          {activeCopy.titleLead} <em>{activeCopy.titleAccent}</em>
          {activeCopy.titleTail}
        </h2>
        <p className={styles.facts}>{activeCopy.facts}</p>
      </header>

      <div className={styles.journey}>
        {activeCopy.parts.map((part, partIndex) => {
          const partExpanded = expandedParts.includes(partIndex);
          const partId = `${instanceId}-part-${partIndex}`;
          return (
            <div className={styles.part} key={part.label} data-part={partIndex + 1}>
              <button
                type="button"
                className={styles.partCard}
                disabled={!compact}
                aria-expanded={!compact || partExpanded}
                aria-controls={partId}
                onClick={() => togglePart(partIndex)}
              >
                <span className={styles.partIcon} aria-hidden="true">
                  <CalendarDays size={26} strokeWidth={1.7} />
                </span>
                <span className={styles.partText}>
                  <span className={styles.partLabel}>{part.label}</span>
                  <strong className={styles.partRange}>{part.range}</strong>
                  <span className={styles.partCaption}>{part.caption}</span>
                  <strong className={styles.mobileRange}>
                    {activeCopy.weeksLabel} {part.range}
                  </strong>
                </span>
                <ChevronDown className={styles.partChevron} size={20} aria-hidden="true" />
              </button>
              <ol
                id={partId}
                className={styles.weekList}
                start={part.start}
                aria-label={part.label}
                data-expanded={partExpanded}
              >
                {part.weeks.map((item) => {
                  const weekCode = `${activeCopy.weekPrefix}${String(item.week).padStart(2, "0")}`;
                  if (item.kind === "visit") {
                    return (
                      <li
                        className={`${styles.week} ${styles.visit} ${partIndex === 1 ? styles.secondVisit : ""}`}
                        key={item.week}
                      >
                        <span className={styles.node} aria-hidden="true" />
                        <div className={styles.visitBand}>
                          <span className={styles.visitCode}>{weekCode}</span>
                          <strong>{item.label}</strong>
                          <span className={styles.visitMark} aria-hidden="true">
                            {partIndex === 1 ? (
                              <Landmark size={18} strokeWidth={1.75} />
                            ) : (
                              <Building2 size={18} strokeWidth={1.75} />
                            )}
                          </span>
                        </div>
                      </li>
                    );
                  }
                  const weekExpanded = expandedWeeks.includes(item.week);
                  const outputId = `${instanceId}-week-${item.week}`;
                  return (
                    <li className={`${styles.week} ${styles.classWeek}`} key={item.week}>
                      <span className={styles.node} aria-hidden="true" />
                      <div className={styles.weekContent}>
                        <div className={styles.weekMain}>
                          <span
                            className={styles.weekCode}
                            aria-label={`${activeCopy.weekLabel} ${item.week}`}
                          >
                            {weekCode}
                          </span>
                          <span
                            className={styles.weekChip}
                            data-week={item.week}
                            aria-hidden="true"
                          >
                            <WeekSemanticIcon week={item.week} />
                          </span>
                          <span className={styles.sessions}>
                            {activeCopy.sessionLabel} {item.sessions}
                          </span>
                          <h3>
                            <button
                              type="button"
                              className={styles.weekToggle}
                              disabled={!compact}
                              aria-expanded={!compact || weekExpanded}
                              aria-controls={outputId}
                              onClick={() => toggleWeek(item.week)}
                            >
                              <span>{item.focus}</span>
                              <ChevronDown
                                className={styles.weekChevron}
                                size={19}
                                aria-hidden="true"
                              />
                            </button>
                          </h3>
                        </div>
                        <p id={outputId} className={styles.output} data-expanded={weekExpanded}>
                          {item.output}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}
