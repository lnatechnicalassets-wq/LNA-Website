"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowRight, Pause, Play } from "lucide-react";
import type { Course, Mentor } from "@/lib/content";
import {
  courseDetailHeroCopy as copy,
  courseHeroPortraitFrames,
} from "@/lib/content/course-detail-hero";
import type { CourseHeroConfig } from "@/lib/courses/course-definition";
import { getMentorCompanyLogo } from "@/lib/mentors";
import { usesMentorMediaSource } from "@/lib/mentor-media";
import { OfficialCompanyLogo } from "@/components/home/company-logo";
import styles from "./course-overview-hero.module.css";
import art from "./mto-hero-art.module.css";
import pair from "./mto-hero-pair.module.css";

interface Props {
  course: Course;
  mentors: Mentor[];
  fee: string;
  originalFee?: string;
  status: ReactNode;
  enrollmentOpen?: boolean;
  enrollment: ReactNode;
  schedule: string;
  venue: string;
  dates?: string;
  onMeetMentors: () => void;
  onViewCurriculum?: () => void;
  heroConfig?: CourseHeroConfig;
}

const ROTATION_MS = 3000;

function MentorImage({
  mentor,
  avatar = false,
  hero = false,
}: {
  mentor: Mentor;
  avatar?: boolean;
  hero?: boolean;
}) {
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
      sizes={
        avatar
          ? "80px"
          : hero
            ? "(max-width: 599px) 55vw, (max-width: 1023px) 40vw, 30vw"
            : "(max-width: 899px) 45vw, (max-width: 1600px) 25vw, 560px"
      }
      loading={avatar ? "lazy" : "eager"}
      unoptimized={usesMentorMediaSource(src)}
      className={hero ? art.portraitImage : styles.portraitImage}
      onError={() => setFailed(true)}
    />
  );
}

/** Shared with the MTO faculty carousel: the same photo, identity and verified employer mark. */
export function HeroMentorCard({
  mentor,
  secondary = false,
  showcase = false,
}: {
  mentor: Mentor;
  secondary?: boolean;
  showcase?: boolean;
}) {
  const logo = getMentorCompanyLogo(mentor);
  return (
    <article
      className={
        showcase
          ? styles.showcasePortrait
          : secondary
            ? styles.secondaryPortrait
            : styles.primaryPortrait
      }
      data-testid={showcase ? "course-mentor-card" : "course-hero-portrait"}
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
            {logo && <OfficialCompanyLogo src={logo.src} alt="" size="card" />}
            <span>{mentor.organization}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Two real faculty slots on both desktop and phone; all roster members remain selectable. */
export function CourseOverviewHero({
  course,
  mentors,
  fee,
  originalFee,
  status,
  enrollmentOpen = false,
  enrollment,
  onMeetMentors,
  onViewCurriculum,
  heroConfig,
}: Props) {
  const distinctMentors = mentors.filter(
    (mentor, index) => mentors.findIndex((other) => other.id === mentor.id) === index
  );
  const preferred: readonly string[] = copy.featuredMentorIds;
  const roster = [...distinctMentors].sort((a, b) => {
    const aIndex = preferred.indexOf(a.id);
    const bIndex = preferred.indexOf(b.id);
    if (aIndex === -1 && bIndex === -1) return 0;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
  const titleWords = course.title.trim().split(/\s+/);
  const finalWord = titleWords.pop();
  return (
    <section
      className={art.hero}
      data-no-faculty={roster.length === 0 || undefined}
      aria-labelledby="course-hero-title"
      data-testid="course-overview-hero"
    >
      <div className={art.intro}>
        <p className={art.kicker}>{course.category}</p>
        <h1 id="course-hero-title" className={art.title}>
          <span className={art.titleLead}>{titleWords.join(" ")}</span>
          {titleWords.length > 0 && " "}
          <span>{finalWord}</span>
        </h1>
        <p className={art.subtitle}>{course.subtitle || course.summary}</p>
        <p className={art.description}>{heroConfig?.description ?? copy.description}</p>
      </div>
      {roster.length > 0 && (
        <Faculty
          key={roster.map((mentor) => mentor.id).join("|")}
          mentors={roster}
          onMeetMentors={onMeetMentors}
        />
      )}
      <div className={art.actionRow}>
        <div className={art.fee}>
          <span>{heroConfig?.feeLabel ?? copy.fee}</span>
          {originalFee && <s aria-label={copy.originalFee}>{originalFee}</s>}
          <strong
            data-testid="course-payable-fee"
            data-standard-price={
              (/^(?:BDT\s*|৳)[\d,]+$/.test(fee) && fee.length <= 14) || fee.trim().length <= 4
            }
          >
            {fee}
          </strong>
        </div>
        <div className={art.status} data-open={enrollmentOpen || undefined}>
          {enrollmentOpen && <span className={art.openNow}>{copy.openNow}</span>}
          <span className={art.statusText}>{status}</span>
        </div>
        <div className={art.enrollment}>{enrollment}</div>
        {onViewCurriculum && (
          <button type="button" className={art.curriculum} onClick={onViewCurriculum}>
            {copy.viewCurriculum} <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <dl className={art.facts} aria-label={copy.facts} data-testid="course-hero-stats">
        {(
          heroConfig?.facts ?? [
            { value: copy.sessions.value, label: copy.sessions.label },
            { value: copy.visits.value, label: copy.visits.label },
            { value: String(roster.length), label: copy.mentors, useMentorCount: true },
          ]
        ).map((fact) => {
          if (fact.useMentorCount && roster.length === 0) return null;
          return (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.useMentorCount ? roster.length : fact.value}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/** Only source-matched originals receive measured canvas/crop normalization. */
function HeroPortrait({ mentor, priority = false }: { mentor: Mentor; priority?: boolean }) {
  const frame = courseHeroPortraitFrames[mentor.id];
  const calibrated = frame && mentor.portraitSrc && frame.sources.includes(mentor.portraitSrc);
  const [failed, setFailed] = useState(false);
  if (!calibrated || failed) return <MentorImage key={mentor.portraitSrc} mentor={mentor} hero />;
  const [x, y, width, height] = frame.crop;
  return (
    <div
      className={art.portraitCrop}
      data-portrait-framing={mentor.id}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <Image
        src={mentor.portraitSrc!}
        alt=""
        width={frame.sourceWidth}
        height={frame.sourceHeight}
        loading="eager"
        fetchPriority={priority ? "high" : undefined}
        sizes="(max-width: 599px) 65vw, (max-width: 1023px) 46vw, 440px"
        className={art.normalizedImage}
        style={{
          position: "absolute",
          width: `${(frame.sourceWidth / width) * 100}%`,
          height: `${(frame.sourceHeight / height) * 100}%`,
          left: `${(-x / width) * 100}%`,
          top: `${(-y / height) * 100}%`,
          right: "auto",
          bottom: "auto",
          maxWidth: "none",
        }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function FeaturedMentorCard({ mentor, position }: { mentor: Mentor; position: number }) {
  // Known roster IDs resolve their canonical employer mark instead of trusting a stale
  // per-record override. Scope this safeguard to this hero; shared mentor UI is unchanged.
  const logo = getMentorCompanyLogo(
    courseHeroPortraitFrames[mentor.id]
      ? { id: mentor.id, organization: mentor.organization }
      : mentor
  );
  return (
    <article
      className={pair.mentor}
      data-position={position}
      data-mentor-id={mentor.id}
      data-testid="course-hero-portrait"
      aria-label={mentor.name}
    >
      <div className={pair.backplate} aria-hidden="true" />
      <div className={pair.photo}>
        <HeroPortrait
          key={`${mentor.id}:${mentor.portraitSrc}`}
          mentor={mentor}
          priority={position === 0}
        />
      </div>
      <div className={pair.identity}>
        <span className={pair.mentorLabel}>{copy.mentorLabel}</span>
        <h2>{mentor.name}</h2>
        <p className={pair.role}>{mentor.role}</p>
        <div className={pair.employer}>
          {logo && (
            <OfficialCompanyLogo
              key={`${mentor.id}:${logo.src}`}
              src={logo.src}
              alt=""
              size="card"
            />
          )}
          <span>{mentor.organization}</span>
        </div>
      </div>
    </article>
  );
}

function Faculty({ mentors, onMeetMentors }: { mentors: Mentor[]; onMeetMentors: () => void }) {
  const [order, setOrder] = useState(() => mentors.map((mentor) => mentor.id));
  const [slot, setSlot] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [visible, setVisible] = useState(typeof IntersectionObserver === "undefined");
  const [documentVisible, setDocumentVisible] = useState(true);
  const section = useRef<HTMLDivElement>(null);
  const byId = new Map(mentors.map((mentor) => [mentor.id, mentor]));
  const slotCount = Math.min(2, order.length);
  const canRotate = order.length > slotCount;
  const rotate = (nextId: string) => {
    setOrder((current) => {
      const inactiveIndex = current.indexOf(nextId);
      if (inactiveIndex < slotCount) return current;
      const next = [...current];
      [next[slot], next[inactiveIndex]] = [next[inactiveIndex], next[slot]];
      return next;
    });
    setSlot((current) => (current + 1) % slotCount);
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
      setOrder((current) => {
        const next = [...current];
        const incoming = next.splice(slotCount, 1)[0];
        const outgoing = next[slot];
        next[slot] = incoming;
        next.push(outgoing);
        return next;
      });
      setSlot((current) => (current + 1) % slotCount);
    }, ROTATION_MS);
    return () => window.clearTimeout(timer);
  }, [
    canRotate,
    paused,
    hovered,
    focused,
    reducedMotion,
    visible,
    documentVisible,
    order,
    slot,
    slotCount,
  ]);
  return (
    <div
      ref={section}
      className={`${art.faculty} ${pair.faculty}`}
      data-count={slotCount}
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
      <div className={pair.stage}>
        {order.slice(0, slotCount).map((id, position) => (
          <FeaturedMentorCard
            key={`${position}:${id}`}
            mentor={byId.get(id)!}
            position={position}
          />
        ))}
      </div>
      <div className={`${art.roster} ${pair.controls}`}>
        {canRotate && (
          <div className={art.avatars} role="group" aria-label={copy.showMentor}>
            {order.slice(slotCount).map((id, index) => {
              const mentor = byId.get(id)!;
              return (
                <button
                  key={index}
                  type="button"
                  className={art.avatar}
                  aria-label={`${copy.showMentor}: ${mentor.name}`}
                  title={mentor.name}
                  onClick={() => rotate(id)}
                >
                  <MentorImage mentor={mentor} avatar hero />
                </button>
              );
            })}
          </div>
        )}
        <button
          type="button"
          onClick={onMeetMentors}
          className={`${art.textAction} ${pair.directory}`}
        >
          {copy.meetMentors} <ArrowRight size={16} aria-hidden="true" />
        </button>
        {canRotate && !reducedMotion && (
          <button
            type="button"
            className={art.pause}
            onClick={() => setPaused(!paused)}
            aria-label={paused ? copy.play : copy.pause}
            aria-pressed={paused}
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
  );
}
