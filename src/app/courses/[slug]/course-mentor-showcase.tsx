"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { Mentor } from "@/lib/content";
import { OfficialCompanyLogo } from "@/components/home/company-logo";
import { courseHeroPortraitFrames } from "@/lib/content/course-detail-hero";
import { courseMentorShowcaseCopy as copy } from "@/lib/content/course-mentor-showcase";
import { getMentorCompanyLogo } from "@/lib/mentors";
import { usesMentorMediaSource } from "@/lib/mentor-media";
import styles from "./course-mentor-showcase.module.css";

const ROTATION_MS = 3000;

interface CourseMentorShowcaseProps {
  mentors: Mentor[];
}

/** Section-local card: do not restyle the previously approved hero or shared portrait UI. */
function ShowcaseMentorCard({ mentor }: { mentor: Mentor }) {
  const [failed, setFailed] = useState(false);
  const frame = courseHeroPortraitFrames[mentor.id];
  const calibrated = frame && mentor.portraitSrc && frame.sources.includes(mentor.portraitSrc);
  const logo = getMentorCompanyLogo(
    frame ? { id: mentor.id, organization: mentor.organization } : mentor
  );
  return (
    <article
      className={styles.mentorCard}
      data-testid="course-mentor-card"
      aria-label={mentor.name}
    >
      <div className={styles.photo}>
        {!mentor.portraitSrc || failed ? (
          <span className={styles.initials} aria-hidden="true">
            {mentor.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </span>
        ) : calibrated ? (
          <div
            className={styles.portraitCanvas}
            style={{ aspectRatio: `${frame.crop[2]} / ${frame.crop[3]}` }}
            data-portrait-framing={mentor.id}
          >
            <Image
              src={mentor.portraitSrc}
              alt=""
              width={frame.sourceWidth}
              height={frame.sourceHeight}
              sizes="(max-width: 599px) 100vw, 560px"
              unoptimized={usesMentorMediaSource(mentor.portraitSrc)}
              className={styles.normalizedImage}
              style={{
                position: "absolute",
                width: `${(frame.sourceWidth / frame.crop[2]) * 100}%`,
                height: `${(frame.sourceHeight / frame.crop[3]) * 100}%`,
                left: `${(-frame.crop[0] / frame.crop[2]) * 100}%`,
                top: `${(-frame.crop[1] / frame.crop[3]) * 100}%`,
                maxWidth: "none",
              }}
              onError={() => setFailed(true)}
            />
          </div>
        ) : (
          <Image
            src={mentor.portraitSrc}
            alt=""
            fill
            sizes="(max-width: 599px) 76vw, (max-width: 1023px) 50vw, 360px"
            unoptimized={usesMentorMediaSource(mentor.portraitSrc)}
            className={styles.unframedImage}
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <div className={styles.identity}>
        <span className={styles.mentorLabel}>{copy.mentorLabel}</span>
        <h3>{mentor.name}</h3>
        <p className={styles.role}>{mentor.role}</p>
        {Boolean(logo || mentor.organization) && (
          <div className={styles.employer}>
            {logo && (
              <span className={styles.employerLogo}>
                <OfficialCompanyLogo src={logo.src} alt="" size="card" />
              </span>
            )}
            <span className={styles.organization}>{mentor.organization}</span>
          </div>
        )}
      </div>
    </article>
  );
}

/** Reference s3: an editorial introduction beside a single sharp portrait and glass fan. */
export function CourseMentorShowcase({ mentors }: CourseMentorShowcaseProps) {
  const roster = useMemo(
    () =>
      mentors.filter(
        (mentor, index) => mentors.findIndex((item) => item.id === mentor.id) === index
      ),
    [mentors]
  );
  const sectionRef = useRef<HTMLElement>(null);
  const keyboardFocusRef = useRef(false);
  const directoryTriggerRef = useRef<HTMLButtonElement>(null);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(
      0,
      roster.findIndex((mentor) => mentor.id === copy.initialMentorId)
    )
  );
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [inView, setInView] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const count = roster.length;
  const currentIndex = count ? activeIndex % count : 0;
  const canRotate = count > 1;
  const playing =
    canRotate &&
    !userPaused &&
    !hovered &&
    !focusWithin &&
    !directoryOpen &&
    !reducedMotion &&
    inView &&
    documentVisible;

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
    const timer = window.setTimeout(
      () => setActiveIndex((current) => (current + 1) % count),
      ROTATION_MS
    );
    return () => window.clearTimeout(timer);
  }, [activeIndex, count, playing]);

  const showMentor = (next: number) => {
    if (!count) return;
    const index = ((next % count) + count) % count;
    setActiveIndex(index);
    setDirectoryOpen(false);
    setAnnouncement(copy.selected(roster[index].name));
  };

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
      onPointerDownCapture={() => {
        keyboardFocusRef.current = false;
      }}
      onKeyDownCapture={() => {
        keyboardFocusRef.current = true;
      }}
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
      <div className={styles.backdrop} aria-hidden="true">
        <span className={styles.warmSweep} />
      </div>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="course-mentors-heading">
          {copy.titleLead} <em>{copy.titleAccent}</em>
        </h2>
        <p className={styles.lead}>{copy.introduction}</p>
        <div className={styles.directoryWrap}>
          <button
            ref={directoryTriggerRef}
            type="button"
            aria-expanded={directoryOpen}
            aria-controls="mto-mentor-directory"
            className={styles.directoryTrigger}
            onClick={() => setDirectoryOpen((open) => !open)}
          >
            {copy.directoryTrigger} <ArrowRight size={16} aria-hidden="true" />
          </button>
          {directoryOpen && (
            <div
              id="mto-mentor-directory"
              className={styles.directory}
              role="group"
              aria-label={copy.directoryLabel}
            >
              <p className={styles.directoryHeading}>{copy.directoryHeading}</p>
              {roster.map((mentor, index) => (
                <button
                  type="button"
                  key={mentor.id}
                  aria-pressed={index === currentIndex}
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

      <div
        className={styles.stage}
        role="group"
        aria-roledescription="carousel"
        aria-label={copy.carouselLabel}
      >
        <div className={styles.cardTrack} aria-live="off">
          <ShowcaseMentorCard
            key={`${roster[currentIndex].id}:${roster[currentIndex].portraitSrc}`}
            mentor={roster[currentIndex]}
          />
        </div>
        {canRotate && (
          <>
            <button
              type="button"
              aria-label={copy.previous}
              className={`${styles.stageArrow} ${styles.stageArrowPrev}`}
              onClick={() => showMentor(currentIndex - 1)}
            >
              <ArrowLeft size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={copy.next}
              className={`${styles.stageArrow} ${styles.stageArrowNext}`}
              onClick={() => showMentor(currentIndex + 1)}
            >
              <ArrowRight size={19} aria-hidden="true" />
            </button>
          </>
        )}
        <div className={styles.toolbar}>
          <div className={styles.progress} role="group" aria-label={copy.selectLabel}>
            {roster.map((mentor, index) => (
              <button
                key={mentor.id}
                type="button"
                className={styles.progressButton}
                aria-label={copy.showMentor(mentor.name)}
                aria-pressed={index === currentIndex}
                onClick={() => showMentor(index)}
                data-playing={index === currentIndex && playing ? "true" : undefined}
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
                aria-label={userPaused ? copy.resume : copy.pause}
                aria-pressed={userPaused}
                onClick={() => setUserPaused((value) => !value)}
              >
                {userPaused ? (
                  <Play size={15} aria-hidden="true" />
                ) : (
                  <Pause size={15} aria-hidden="true" />
                )}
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
