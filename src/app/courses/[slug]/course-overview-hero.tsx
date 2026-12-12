"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowRight, Pause, Play } from "lucide-react";
import type { Course, Mentor } from "@/lib/content";
import { courseDetailHeroCopy as copy } from "@/lib/content/course-detail-hero";
import { getMentorCompanyLogo } from "@/lib/mentors";
import { usesMentorMediaSource } from "@/lib/mentor-media";
import { OfficialCompanyLogo } from "@/components/home/company-logo";
import styles from "./course-overview-hero.module.css";

interface Props {
  course: Course;
  mentors: Mentor[];
  fee: string;
  originalFee?: string;
  status: ReactNode;
  enrollment: ReactNode;
  schedule: string;
  venue: string;
  dates?: string;
  onMeetMentors: () => void;
}

const ROTATION_MS = 3000;

function MentorImage({ mentor, avatar = false }: { mentor: Mentor; avatar?: boolean }) {
  const src = mentor.portraitSrc;
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className={styles.initials} aria-hidden="true">
        {mentor.name
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={avatar ? "80px" : "(max-width: 899px) 45vw, (max-width: 1600px) 25vw, 560px"}
      loading={avatar ? "lazy" : "eager"}
      unoptimized={usesMentorMediaSource(src)}
      className={styles.portraitImage}
      onError={() => setFailed(true)}
    />
  );
}

function Portrait({ mentor, secondary = false }: { mentor: Mentor; secondary?: boolean }) {
  const logo = getMentorCompanyLogo(mentor);
  return (
    <article
      className={secondary ? styles.secondaryPortrait : styles.primaryPortrait}
      data-testid="course-hero-portrait"
      aria-label={mentor.name}
    >
      <div key={mentor.id} className={styles.portraitContent}>
        <div className={styles.photo}>
          <MentorImage mentor={mentor} />
        </div>
        <div className={styles.identity}>
          <span className={styles.mentorLabel}>{copy.mentorLabel}</span>
          <h2>{mentor.name}</h2>
          <p>{mentor.role}</p>
          <div className={styles.employer}>
            {logo && <OfficialCompanyLogo src={logo.src} alt={logo.alt} size="card" />}
            <span>{mentor.organization}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Two featured faculty slots plus the remaining roster, with no duplicated mentor. */
export function CourseOverviewHero({
  course,
  mentors,
  fee,
  originalFee,
  status,
  enrollment,
  schedule,
  venue,
  dates,
  onMeetMentors,
}: Props) {
  const roster = mentors.filter(
    (mentor, index) => mentors.findIndex((other) => other.id === mentor.id) === index
  );
  const rosterKey = roster.map((mentor) => mentor.id).join("|");
  const titleWords = course.title.trim().split(/\s+/);
  const finalWord = titleWords.pop();
  return (
    <section
      className={styles.hero}
      data-no-faculty={roster.length === 0 || undefined}
      aria-labelledby="course-hero-title"
      data-testid="course-overview-hero"
    >
      <div className={styles.copy}>
        <div className={styles.kicker}>{course.category}</div>
        <h1 id="course-hero-title" className={styles.title}>
          {titleWords.join(" ")}
          {titleWords.length > 0 && " "}
          <span>{finalWord}</span>
        </h1>
        <p className={styles.subtitle}>{course.subtitle || course.summary}</p>
        <div className={styles.actionRow}>
          <div className={styles.enrollment}>{enrollment}</div>
          <div className={styles.fee}>
            <span>{originalFee ? copy.discountedFee : copy.fee}</span>
            <div className={styles.feeValues}>
              {originalFee && <s aria-label={copy.originalFee}>{originalFee}</s>}
              <strong data-testid="course-payable-fee">{fee}</strong>
            </div>
          </div>
        </div>
        <div className={styles.status}>{status}</div>
        <dl className={styles.stats} aria-label={copy.facts} data-testid="course-hero-stats">
          <div className={styles.session}>
            <dt>{copy.sessions.label}</dt>
            <dd>{copy.sessions.value}</dd>
            <dd className={styles.sessionDetail}>{copy.sessions.detail}</dd>
          </div>
          <div className={styles.visits}>
            <dt>{copy.visits.label}</dt>
            <dd>{copy.visits.value.padStart(2, "0")}</dd>
          </div>
          <div className={styles.skills}>
            <dt>{copy.skills}</dt>
            <dd>{String(course.learningOutcomes.length).padStart(2, "0")}</dd>
          </div>
          <div className={styles.mentors}>
            <dt>{copy.mentors}</dt>
            <dd>{String(roster.length).padStart(2, "0")}</dd>
          </div>
        </dl>
        <dl className={styles.logistics}>
          <div>
            <dt>{copy.schedule}</dt>
            <dd>{schedule}</dd>
          </div>
          {dates && (
            <div>
              <dt>{copy.dates}</dt>
              <dd>{dates}</dd>
            </div>
          )}
          {venue && (
            <div>
              <dt>{copy.venue}</dt>
              <dd>{venue}</dd>
            </div>
          )}
        </dl>
      </div>
      {roster.length > 0 && (
        <Faculty key={rosterKey} mentors={roster} onMeetMentors={onMeetMentors} />
      )}
    </section>
  );
}

function Faculty({ mentors, onMeetMentors }: { mentors: Mentor[]; onMeetMentors: () => void }) {
  const [order, setOrder] = useState(() => mentors.map((mentor) => mentor.id));
  const [slot, setSlot] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [visible, setVisible] = useState(typeof IntersectionObserver === "undefined");
  const [documentVisible, setDocumentVisible] = useState(true);
  const section = useRef<HTMLDivElement>(null);
  const byId = new Map(mentors.map((mentor) => [mentor.id, mentor]));
  const canRotate = order.length > 2;
  const rotate = (nextId: string) => {
    setOrder((current) => {
      const inactiveIndex = current.indexOf(nextId);
      if (inactiveIndex < 2) return current;
      const next = [...current];
      [next[slot], next[inactiveIndex]] = [next[inactiveIndex], next[slot]];
      return next;
    });
    setSlot((current) => 1 - current);
  };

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
        : new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
            threshold: 0.15,
          });
    if (section.current) observer?.observe(section.current);
    return () => {
      motion?.removeEventListener?.("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!canRotate || paused || hovered || focused || reducedMotion || !visible || !documentVisible)
      return;
    const timer = window.setTimeout(() => {
      // Move the oldest inactive mentor into the next slot; the outgoing mentor
      // joins the back of the queue, making every mentor visible in turn.
      setOrder((current) => {
        const next = [...current];
        const incoming = next.splice(2, 1)[0];
        const outgoing = next[slot];
        next[slot] = incoming;
        next.push(outgoing);
        return next;
      });
      setSlot((current) => 1 - current);
    }, ROTATION_MS);
    return () => window.clearTimeout(timer);
  }, [canRotate, paused, hovered, focused, reducedMotion, visible, documentVisible, order, slot]);

  return (
    <div
      ref={section}
      className={styles.faculty}
      data-single={order.length === 1 || undefined}
      role="group"
      aria-label={copy.faculty}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <Portrait mentor={byId.get(order[0])!} />
      {order.length === 1 && (
        <button type="button" onClick={onMeetMentors} className={styles.textAction}>
          {copy.meetMentors} <ArrowRight size={15} aria-hidden="true" />
        </button>
      )}
      {order.length > 1 && (
        <div className={styles.secondColumn}>
          <Portrait mentor={byId.get(order[1])!} secondary />
          <div className={styles.roster}>
            {canRotate && (
              <div className={styles.avatars} role="group" aria-label={copy.showMentor}>
                {order.slice(2).map((id, index) => {
                  const mentor = byId.get(id)!;
                  return (
                    <button
                      key={index}
                      type="button"
                      className={styles.avatar}
                      aria-label={`${copy.showMentor}: ${mentor.name}`}
                      title={mentor.name}
                      onClick={() => rotate(id)}
                    >
                      <MentorImage key={id} mentor={mentor} avatar />
                    </button>
                  );
                })}
              </div>
            )}
            <div className={styles.rosterControls}>
              <button type="button" onClick={onMeetMentors} className={styles.textAction}>
                {copy.meetMentors} <ArrowRight size={15} aria-hidden="true" />
              </button>
              {canRotate && !reducedMotion && (
                <button
                  type="button"
                  className={styles.pause}
                  onClick={() => setPaused(!paused)}
                  aria-label={paused ? copy.play : copy.pause}
                  title={paused ? copy.play : copy.pause}
                >
                  {paused ? (
                    <Play size={16} aria-hidden="true" />
                  ) : (
                    <Pause size={16} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
