"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { Mentor } from "@/lib/content";
import { HeroMentorCard } from "./course-overview-hero";
import styles from "./course-mentor-showcase.module.css";

const ROTATION_MS = 3000;

interface CourseMentorShowcaseProps {
  mentors: Mentor[];
}

/** Concept B: compact ivory editorial panel and angled, overlapping faculty portraits. */
export function CourseMentorShowcase({ mentors }: CourseMentorShowcaseProps) {
  const roster = useMemo(
    () => mentors.filter((mentor, index) => mentors.findIndex((item) => item.id === mentor.id) === index),
    [mentors]
  );
  const sectionRef = useRef<HTMLElement>(null);
  const keyboardFocusRef = useRef(false);
  const directoryTriggerRef = useRef<HTMLButtonElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [inView, setInView] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const count = roster.length;
  const canRotate = count > 1;
  const playing =
    canRotate && !userPaused && !hovered && !focusWithin && !directoryOpen &&
    !reducedMotion && inView && documentVisible;

  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(Boolean(motion?.matches));
    const syncVisibility = () => setDocumentVisible(document.visibilityState !== "hidden");
    syncMotion();
    syncVisibility();
    motion?.addEventListener?.("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
            threshold: 0.08,
          });
    if (sectionRef.current) observer?.observe(sectionRef.current);
    return () => {
      motion?.removeEventListener?.("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setActiveIndex((current) => (current + 1) % count), ROTATION_MS);
    return () => window.clearTimeout(timer);
  }, [activeIndex, count, playing]);

  const showMentor = (next: number) => {
    if (!count) return;
    const index = ((next % count) + count) % count;
    setActiveIndex(index);
    setDirectoryOpen(false);
    setAnnouncement(`${roster[index].name} selected`);
  };

  // Keep the current mentor centered and the previous/next mentors behind.
  // Two-mentor rosters show a single right-hand preview; one shows only the hero.
  const visibleMentors = count === 1
    ? [{ mentor: roster[activeIndex], position: 1 }]
    : count === 2
      ? [
          { mentor: roster[activeIndex], position: 1 },
          { mentor: roster[(activeIndex + 1) % count], position: 2 },
        ]
      : [
          { mentor: roster[(activeIndex - 1 + count) % count], position: 0 },
          { mentor: roster[activeIndex], position: 1 },
          { mentor: roster[(activeIndex + 1) % count], position: 2 },
        ];

  if (!count) return null;

  return (
    <section
      id="course-mentors"
      ref={sectionRef}
      className={styles.section}
      aria-labelledby="course-mentors-heading"
      data-testid="course-mentor-showcase"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onPointerDownCapture={() => { keyboardFocusRef.current = false; }}
      onKeyDownCapture={() => { keyboardFocusRef.current = true; }}
      onFocusCapture={() => setFocusWithin(keyboardFocusRef.current)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && directoryOpen) {
          setDirectoryOpen(false);
          directoryTriggerRef.current?.focus();
        }
      }}
    >
      <div className={styles.intro}>
        <p className={styles.eyebrow}>
          <span aria-hidden="true" className={styles.slash}>/</span> OUR
        </p>
        <h2 id="course-mentors-heading">Mentors</h2>
        <p className={styles.lead}>
          Learn from professionals who build, lead and ship real-world solutions.
        </p>
        <p className={styles.introDetail}>Perspective from the field</p>
        <div className={styles.directoryWrap}>
          <button
            ref={directoryTriggerRef}
            type="button"
            aria-expanded={directoryOpen}
            aria-controls="mto-mentor-directory"
            className={styles.directoryTrigger}
            onClick={() => setDirectoryOpen((open) => !open)}
          >
            All Mentors <ArrowRight size={16} aria-hidden="true" />
          </button>
          {directoryOpen && (
            <div id="mto-mentor-directory" className={styles.directory} role="group" aria-label="Choose a mentor">
              <p className={styles.directoryHeading}>EXPLORE OUR FACULTY</p>
              {roster.map((mentor, index) => (
                <button
                  type="button"
                  key={mentor.id}
                  aria-pressed={index === activeIndex}
                  className={styles.directoryItem}
                  onClick={() => {
                    showMentor(index);
                    directoryTriggerRef.current?.focus();
                  }}
                >
                  <span>{mentor.name}</span>
                  <small>{mentor.organization || mentor.role}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.stage} role="group" aria-roledescription="carousel" aria-label="MTO mentor carousel">
        <div className={styles.stageLabel}>The people behind the program</div>
        <div className={styles.cardTrack} aria-live="off" data-count={visibleMentors.length}>
          {visibleMentors.map(({ mentor, position }) => (
            <div
              key={`${mentor.id}-${position}`}
              className={styles.cardSlot}
              data-position={position}
              aria-hidden={position !== 1 ? "true" : undefined}
            >
              <HeroMentorCard mentor={mentor} showcase />
            </div>
          ))}
        </div>
        {canRotate && (
          <>
            <button
              type="button"
              aria-label="Previous mentor"
              className={`${styles.stageArrow} ${styles.stageArrowPrev}`}
              onClick={() => showMentor(activeIndex - 1)}
            >
              <ArrowLeft size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next mentor"
              className={`${styles.stageArrow} ${styles.stageArrowNext}`}
              onClick={() => showMentor(activeIndex + 1)}
            >
              <ArrowRight size={19} aria-hidden="true" />
            </button>
          </>
        )}
        <div className={styles.toolbar}>
          <div className={styles.progress} role="group" aria-label="Select a mentor">
            {roster.map((mentor, index) => (
              <button
                key={mentor.id}
                type="button"
                className={styles.progressButton}
                aria-label={`Show ${mentor.name}`}
                aria-pressed={index === activeIndex}
                onClick={() => showMentor(index)}
                data-playing={index === activeIndex && playing ? "true" : undefined}
              >
                <span className={styles.progressFill} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className={styles.controls}>
            {canRotate && !reducedMotion && (
              <button
                type="button"
                className={styles.pauseControl}
                aria-label={userPaused ? "Resume mentor rotation" : "Pause mentor rotation"}
                aria-pressed={userPaused}
                onClick={() => setUserPaused((value) => !value)}
              >
                {userPaused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      </div>
      <span className={styles.screenReaderOnly} role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </section>
  );
}
