"use client";

import { useEffect, useId, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { mtoCurriculumCopy as copy } from "@/lib/content/course-curriculum";
import styles from "./mto-curriculum.module.css";

export function MtoCurriculum() {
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
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-curriculum-title">
          {copy.titleLead} <em>{copy.titleAccent}</em>{copy.titleTail}
        </h2>
        <p className={styles.facts}>{copy.facts}</p>
      </header>

      <div className={styles.journey}>
        {copy.parts.map((part, partIndex) => {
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
                <span className={styles.partIcon} aria-hidden="true"><CalendarDays size={26} strokeWidth={1.7} /></span>
                <span className={styles.partText}>
                  <span className={styles.partLabel}>{part.label}</span>
                  <strong className={styles.partRange}>{part.range}</strong>
                  <span className={styles.partCaption}>{part.caption}</span>
                  <strong className={styles.mobileRange}>{copy.weeksLabel} {part.range}</strong>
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
                  const weekCode = `${copy.weekPrefix}${String(item.week).padStart(2, "0")}`;
                  if (item.kind === "visit") {
                    return (
                      <li className={`${styles.week} ${styles.visit} ${partIndex === 1 ? styles.secondVisit : ""}`} key={item.week}>
                        <span className={styles.node} aria-hidden="true" />
                        <div className={styles.visitBand}>
                          <span className={styles.visitCode}>{weekCode}</span>
                          <strong>{item.label}</strong>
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
                          <span className={styles.weekCode} aria-label={`${copy.weekLabel} ${item.week}`}>{weekCode}</span>
                          <span className={styles.sessions}>{copy.sessionLabel} {item.sessions}</span>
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
                              <ChevronDown className={styles.weekChevron} size={19} aria-hidden="true" />
                            </button>
                          </h3>
                        </div>
                        <p id={outputId} className={styles.output} data-expanded={weekExpanded}>{item.output}</p>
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
