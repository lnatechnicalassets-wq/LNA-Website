"use client";

import { useEffect, useId, useState } from "react";
import {
  ChartNoAxesColumnIncreasing, Brain, UsersRound, Monitor, MessagesSquare,
  Award, LockKeyhole, Check, ChevronRight, ChevronDown, Target, CalendarDays,
} from "lucide-react";
import { mtoAssessmentCopy as copy } from "@/lib/content/course-assessment";
import styles from "./mto-assessment.module.css";

const assessmentIcons = { "01": Brain, "02": UsersRound, "03": Monitor, "04": MessagesSquare };
const outcomeIcons = [Target, CalendarDays] as const;

export function MtoAssessment() {
  const instanceId = useId();
  const [compact, setCompact] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState<string[]>([]);
  const [criteriaExpanded, setCriteriaExpanded] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 760px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);

  const toggleTask = (number: string) => setExpandedTasks((current) =>
    current.includes(number) ? current.filter((item) => item !== number) : [...current, number]
  );

  return (
    <section
      id="course-assessment"
      className={styles.section}
      aria-labelledby="mto-assessment-title"
      data-testid="mto-assessment"
      data-compact={compact}
      data-demo="true"
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-assessment-title">{copy.titleLead} <em>{copy.titleAccent}</em></h2>
        <p className={styles.introduction}>{copy.introduction}</p>
      </header>

      <div className={styles.contentGrid}>
        <div className={styles.assessmentPanel}>
          <div className={styles.panelHeading}>
            <ChartNoAxesColumnIncreasing className={styles.panelIcon} size={30} strokeWidth={2.5} aria-hidden="true" />
            <h3>{copy.assessmentLabel}</h3>
            <span className={styles.activityCount}>{copy.activityCount(copy.assessments.length)}</span>
          </div>
          <p className={styles.assessmentIntroduction}>{copy.assessmentIntroduction}</p>
          <div className={styles.weightStrip} role="img" aria-label={copy.demo.weightStripLabel}>
            {copy.assessments.map((item) => (
              <span key={item.number} style={{ flex: item.demoWeight }}>{item.demoWeight}%</span>
            ))}
          </div>
          <p className={styles.demoNote}>{copy.demo.weightingNote}</p>
          <ol className={styles.assessmentList}>
            {copy.assessments.map((item) => {
              const Icon = assessmentIcons[item.number];
              const expanded = expandedTasks.includes(item.number);
              const detailId = `${instanceId}-assessment-${item.number}`;
              return (
                <li className={styles.assessmentItem} key={item.number} data-tone={item.number}>
                  <div className={styles.itemHeading}>
                    <span className={styles.itemIcon} aria-hidden="true"><Icon size={29} strokeWidth={1.8} /></span>
                    <span className={styles.itemNumber} aria-hidden="true">{item.number}</span>
                    <h4>
                      <button
                        type="button"
                        className={styles.taskToggle}
                        disabled={!compact}
                        aria-expanded={!compact || expanded}
                        aria-controls={detailId}
                        onClick={() => toggleTask(item.number)}
                      >
                        {item.title}<ChevronRight className={styles.taskChevron} size={18} aria-hidden="true" />
                      </button>
                    </h4>
                    <span className={styles.weight} aria-label={copy.demo.weightLabel(item.demoWeight)}>{item.demoWeight}%</span>
                  </div>
                  <p id={detailId} className={styles.taskDescription} data-expanded={expanded}>{item.description}</p>
                </li>
              );
            })}
          </ol>
        </div>

        <aside className={styles.certificate} aria-labelledby="mto-certificate-title">
          <div className={styles.certificateHeading}>
            <Award className={styles.certificateIcon} size={44} strokeWidth={1.5} aria-hidden="true" />
            <h3 id="mto-certificate-title">{copy.certificateTitle}</h3>
            <span className={styles.proposed}>{copy.demo.proposed}</span>
          </div>
          <p className={styles.certificateIntroduction}>{copy.certificateIntroduction}</p>
          <div className={styles.certificatePreview} role="img" aria-label={copy.demo.certificateDescription}>
            <span className={styles.previewCorner} data-corner="tl" aria-hidden="true" />
            <span className={styles.previewCorner} data-corner="tr" aria-hidden="true" />
            <span className={styles.previewCorner} data-corner="bl" aria-hidden="true" />
            <span className={styles.previewCorner} data-corner="br" aria-hidden="true" />
            <div className={styles.previewContent} aria-hidden="true">
              <span className={styles.laurel}>
                {Array.from({ length: 6 }, (_, index) => <span key={index} style={{ rotate: `${index * 23 - 58}deg` }} />)}
              </span>
              <span className={styles.previewTitle}>{copy.certificateTitle}</span>
              <span className={styles.previewSample}>{copy.demo.sampleLabel}</span>
              <span className={styles.locked}><LockKeyhole size={19} strokeWidth={2} />{copy.demo.locked}</span>
            </div>
          </div>
          <div className={styles.demoProgress} role="img" aria-label={copy.demo.progressDescription}>
            <div className={styles.progressLabels}><span>{copy.demo.progressLabel}</span><strong>{copy.demo.unlockLabel}</strong></div>
            <div className={styles.progressTrack} aria-hidden="true"><span style={{ width: `${copy.demo.progressPercent}%` }} /></div>
          </div>
          <div className={styles.criteriaPanel}>
            <h4>
              <button
                type="button"
                className={styles.criteriaToggle}
                disabled={!compact}
                aria-expanded={!compact || criteriaExpanded}
                aria-controls={`${instanceId}-criteria`}
                onClick={() => setCriteriaExpanded((value) => !value)}
              >
                {copy.criteriaLabel}<ChevronDown size={19} aria-hidden="true" />
              </button>
            </h4>
            <ul id={`${instanceId}-criteria`} className={styles.criteriaList} data-expanded={criteriaExpanded}>
              {copy.criteria.map((criterion) => <li key={criterion}><Check size={16} strokeWidth={3} aria-hidden="true" /><span>{criterion}</span></li>)}
            </ul>
          </div>
        </aside>
      </div>

      <div className={styles.outcomes} aria-label={copy.outcomesLabel}>
        {copy.outcomes.map((outcome, index) => {
          const Icon = outcomeIcons[index] ?? Target;
          return (
            <div className={styles.outcome} key={outcome.title}>
              <span className={styles.outcomeIcon} aria-hidden="true"><Icon size={39} strokeWidth={1.7} /></span>
              <div><h3>{outcome.title}</h3><p>{outcome.description}</p></div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
