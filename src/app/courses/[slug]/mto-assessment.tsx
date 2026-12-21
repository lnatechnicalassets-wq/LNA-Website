"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Timer,
  UsersRound,
  Presentation,
  MessagesSquare,
  MessageCircle,
  LockKeyhole,
  Award,
  Check,
  ChevronRight,
  ChevronDown,
  CalendarDays,
} from "lucide-react";
import { mtoAssessmentCopy as copy } from "@/lib/content/course-assessment";
import type { CourseAssessmentConfig } from "@/lib/courses/course-definition";
import "@/styles/mto-assessment-reference-tokens.css";
import styles from "./mto-assessment.module.css";

const assessmentIcons: Record<string, typeof Timer> = {
  "01": Timer,
  "02": UsersRound,
  "03": Presentation,
  "04": MessagesSquare,
};
const outcomeIcons = [MessageCircle, CalendarDays] as const;

export function MtoAssessment({ config }: { config?: CourseAssessmentConfig }) {
  const showDemoWeights = config ? config.showDemoWeightStrip : true;
  const showDemoCert = config ? config.showDemoCertificateCard : true;
  const showCertCard =
    showDemoCert || Boolean(config?.certificateBadge || config?.criteria?.length);
  const certificateDescription = config?.certificateDescription ?? copy.demo.certificateDescription;
  const certificatePillText = config?.certificateBadge ?? copy.demo.locked;
  const certificateUnlocked = Boolean(config?.certificateUnlocked);
  const progressLabel = config?.progressLabel ?? copy.demo.progressLabel;
  const progressStatusLabel = config?.progressStatusLabel ?? copy.demo.unlockLabel;
  const progressPercent = config?.progressPercent ?? copy.demo.progressPercent;
  const progressDescription = config?.progressLabel
    ? `${progressLabel}: ${progressStatusLabel}`
    : copy.demo.progressDescription;
  const eyebrow = config?.eyebrow ?? copy.eyebrow;
  const titleLead = config?.titleLead ?? copy.titleLead;
  const titleAccent = config?.titleAccent ?? copy.titleAccent;
  const introduction = config?.introduction ?? copy.introduction;
  const assessmentLabel = config?.assessmentLabel ?? copy.assessmentLabel;
  const assessmentIntroduction = config?.assessmentIntroduction ?? copy.assessmentIntroduction;
  const assessments = config?.assessments ?? copy.assessments;
  const activityCountText = config
    ? config.activityCount(assessments.length)
    : copy.activityCount(copy.assessments.length);
  const certificateTitle = config?.certificateTitle ?? copy.certificateTitle;
  const certificateIntroduction = config?.certificateIntroduction ?? copy.certificateIntroduction;
  const criteriaTitle = config?.criteriaTitle ?? copy.criteriaLabel;
  const criteriaList = config?.criteria;
  const outcomesList = config?.outcomes ?? copy.outcomes;
  const instanceId = useId();
  const certRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeTone, setActiveTone] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [criteriaExpanded, setCriteriaExpanded] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 760px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setCompact(media.matches);
    const syncMotion = () => setReducedMotion(motion.matches);
    sync();
    syncMotion();
    media.addEventListener?.("change", sync);
    motion.addEventListener?.("change", syncMotion);
    return () => {
      media.removeEventListener?.("change", sync);
      motion.removeEventListener?.("change", syncMotion);
    };
  }, []);

  const handleCertPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== "mouse") return;
    const el = certRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    el.style.setProperty("--cert-tilt-x", `${((0.5 - y) * 9).toFixed(2)}deg`);
    el.style.setProperty("--cert-tilt-y", `${((x - 0.5) * 9).toFixed(2)}deg`);
  };

  const handleCertPointerLeave = () => {
    const el = certRef.current;
    if (!el) return;
    el.style.setProperty("--cert-tilt-x", "0deg");
    el.style.setProperty("--cert-tilt-y", "0deg");
  };

  const toggleTask = (number: string) =>
    setSelectedTask((current) => (current === number ? null : number));

  return (
    <section
      id="course-assessment"
      className={styles.section}
      aria-labelledby="mto-assessment-title"
      data-testid="mto-assessment"
      data-compact={compact}
      data-demo={showDemoWeights || showDemoCert ? "true" : undefined}
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h2 id="mto-assessment-title">
          {titleLead} <em>{titleAccent}</em>
        </h2>
        <p className={styles.introduction}>{introduction}</p>
      </header>

      <div className={styles.contentGrid}>
        <div className={styles.assessmentPanel}>
          <div className={styles.panelHeading}>
            <h3>{assessmentLabel}</h3>
            <span className={styles.activityCount}>{activityCountText}</span>
          </div>
          <p className={styles.assessmentIntroduction}>{assessmentIntroduction}</p>
          {showDemoWeights && (
            <>
              <div
                className={styles.weightStrip}
                role="img"
                aria-label={copy.demo.weightStripLabel}
              >
                {copy.assessments.map((item) => (
                  <span
                    className={styles.weightSegment}
                    data-tone={item.number}
                    data-active={
                      (!compact && activeTone === item.number) ||
                      selectedTask === item.number ||
                      undefined
                    }
                    key={item.number}
                    style={{ flex: item.demoWeight }}
                    onMouseEnter={() => {
                      if (!compact) setActiveTone(item.number);
                    }}
                    onMouseLeave={() => {
                      if (!compact) setActiveTone(null);
                    }}
                    onClick={() => toggleTask(item.number)}
                  >
                    {item.demoWeight}%
                  </span>
                ))}
              </div>
              <p className={styles.demoNote}>{copy.demo.weightingNote}</p>
            </>
          )}
          <ol className={styles.assessmentList} role="list">
            {assessments.map((item) => {
              const Icon = assessmentIcons[item.number] ?? Timer;
              const expanded = !compact || selectedTask === item.number;
              const detailId = `${instanceId}-assessment-${item.number}`;
              return (
                <li
                  className={styles.assessmentItem}
                  key={item.number}
                  data-tone={item.number}
                  data-active={
                    (!compact && activeTone === item.number) ||
                    (compact && selectedTask === item.number) ||
                    undefined
                  }
                  onMouseEnter={() => {
                    if (!compact) setActiveTone(item.number);
                  }}
                  onMouseLeave={() => {
                    if (!compact) setActiveTone(null);
                  }}
                >
                  <div className={styles.itemHeading}>
                    <span className={styles.itemIcon} aria-hidden="true">
                      <Icon size={35} strokeWidth={1.6} />
                    </span>
                    <span className={styles.itemNumber} aria-hidden="true">
                      {item.number}
                    </span>
                    <h4>
                      <button
                        type="button"
                        className={styles.taskToggle}
                        disabled={!compact}
                        aria-expanded={expanded}
                        aria-controls={detailId}
                        onClick={() => toggleTask(item.number)}
                      >
                        {item.title}
                        <ChevronRight className={styles.taskChevron} size={18} aria-hidden="true" />
                      </button>
                    </h4>
                    {showDemoWeights && typeof item.demoWeight === "number" && (
                      <span
                        className={styles.weight}
                        aria-label={copy.demo.weightLabel(item.demoWeight)}
                      >
                        {item.demoWeight}%
                      </span>
                    )}
                  </div>
                  <p id={detailId} className={styles.taskDescription} data-expanded={expanded}>
                    {item.description}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>

        <aside className={styles.certificate} aria-labelledby="mto-certificate-title">
          <div className={styles.certificateHeading}>
            <h3 id="mto-certificate-title">{certificateTitle}</h3>
          </div>
          <p className={styles.certificateIntroduction}>{certificateIntroduction}</p>
          {showCertCard && (
            <>
              <div
                ref={certRef}
                className={styles.certificatePreview}
                role="img"
                aria-label={certificateDescription}
                title={certificateDescription}
                onPointerMove={handleCertPointerMove}
                onPointerLeave={handleCertPointerLeave}
              >
                <span className={styles.previewFrame} aria-hidden="true" />
                <span className={styles.previewCorner} data-corner="tl" aria-hidden="true" />
                <span className={styles.previewCorner} data-corner="tr" aria-hidden="true" />
                <span className={styles.previewCorner} data-corner="bl" aria-hidden="true" />
                <span className={styles.previewCorner} data-corner="br" aria-hidden="true" />
                <span className={styles.locked} aria-hidden="true">
                  {certificateUnlocked ? (
                    <Award size={22} strokeWidth={2} />
                  ) : (
                    <LockKeyhole size={22} strokeWidth={2} />
                  )}
                  {certificatePillText}
                </span>
              </div>
              <div className={styles.demoProgress} role="img" aria-label={progressDescription}>
                <div className={styles.progressLabels}>
                  <span>{progressLabel}</span>
                  <strong>{progressStatusLabel}</strong>
                </div>
                <div className={styles.progressTrack} aria-hidden="true">
                  <span style={{ width: `${progressPercent}%` }} />
                </div>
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
                    {criteriaTitle}
                    <ChevronDown size={19} aria-hidden="true" />
                  </button>
                </h4>
                <ul
                  id={`${instanceId}-criteria`}
                  className={styles.criteriaList}
                  data-expanded={criteriaExpanded}
                >
                  {(criteriaList ?? copy.criteria).map((criterion) => (
                    <li key={criterion}>
                      <Check size={18} strokeWidth={2} aria-hidden="true" />
                      <span>{criterion}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </aside>
      </div>

      <div className={styles.outcomes} aria-label={copy.outcomesLabel}>
        {outcomesList.map((outcome, index) => {
          const Icon = outcomeIcons[index] ?? MessageCircle;
          return (
            <div className={styles.outcome} key={outcome.title}>
              <span className={styles.outcomeIcon} aria-hidden="true">
                <Icon size={44} strokeWidth={1.5} />
              </span>
              <div className={styles.outcomeContent}>
                <h3>{outcome.title}</h3>
                <p>{outcome.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
