"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Batch, Course, Mentor } from "@/lib/content";
import { courseShowcase as copy } from "@/lib/content/course-showcase";
import { formatPoishaToBDT } from "@/lib/money";
import { getMentorAvatar } from "@/lib/mentors";
import { usesMentorMediaSource } from "@/lib/mentor-media";
import { useMentorQuickView } from "./mentor-quick-view-context";
import styles from "./course-folio.module.css";

type Entry = { course: Course; batch?: Batch; mentors: Mentor[] };
type Phase =
  | "waiting"
  | "blank"
  | "intro"
  | "compose"
  | "mentor"
  | "avatars"
  | "finish"
  | "hold"
  | "collapse"
  | "shift";
const DURATION: Record<Exclude<Phase, "waiting">, number> = {
  blank: 240,
  intro: 600,
  compose: 780,
  mentor: 650,
  avatars: 620,
  finish: 600,
  hold: 4000,
  collapse: 680,
  shift: 680,
};

function FolioCard({
  entry,
  position,
  phase,
  mobile,
  reduced,
}: {
  entry: Entry;
  position: number;
  phase: Phase;
  mobile: boolean;
  reduced: boolean;
}) {
  const { course, batch, mentors } = entry;
  const { openQuickView } = useMentorQuickView();
  const completed = batch?.status === "completed" || (course.id === "irgp" && !batch);
  const status = completed
    ? copy.completed
    : batch?.status === "open_for_enrollment"
      ? copy.open
      : copy.upcoming;
  const fee = batch?.discountFeePoisha ?? batch?.feePoisha;
  const art = copy.artwork[course.id as keyof typeof copy.artwork];
  const visibleMentors = mentors.slice(0, 5);
  const [visitCount, ...visitWords] = copy.visits.split(" ");
  return (
    <article
      className={styles.card}
      data-position={position}
      data-phase={phase}
      data-course-id={course.id}
      aria-hidden={mobile && !reduced && position !== 0 ? true : undefined}
      inert={mobile && !reduced && position !== 0}
    >
      {art && (
        <div className={styles.art} aria-hidden="true">
          <Image
            src={art}
            alt=""
            fill
            sizes="(max-width: 900px) 100vw, (max-width: 1300px) 60vw, 55vw"
            className={styles.artImage}
          />
        </div>
      )}
      <div className={styles.identity}>
        <span className={styles.kicker}>{course.category}</span>
        <h3 className={styles.title}>{course.title}</h3>
        <span className={styles.status}>{status}</span>
      </div>
      <div className={styles.lower}>
        <div className={styles.proof}>
          <strong className={styles.stat}>
            <span className={styles.statNumber}>
              {course.id === "mto-readiness" ? visitCount : course.modules.length}
            </span>{" "}
            {course.id === "mto-readiness" ? visitWords.join(" ") : copy.modules}
          </strong>
          <span className={styles.proofDetail}>
            {course.id === "mto-readiness" && course.learningOutcomes.length > 0
              ? course.learningOutcomes.slice(0, 2).join(" · ")
              : course.subtitle || course.summary}
          </span>
        </div>
        <div className={styles.mentorRow}>
          <div className={styles.mentorCopy}>
            <strong>
              {mentors.length} {copy.mentors}
            </strong>
            <span>
              {mentors
                .slice(0, 2)
                .map((mentor) => mentor.organization)
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <div
            className={styles.avatars}
            role="group"
            aria-label={`${course.title} ${copy.mentors}`}
          >
            {visibleMentors.map((mentor, index) => {
              const avatar = getMentorAvatar(mentor, index);
              return (
                <button
                  key={mentor.id}
                  type="button"
                  onClick={() => openQuickView(mentor)}
                  className={styles.avatar}
                  style={{ "--index": index } as CSSProperties}
                  aria-label={`View mentor profile: ${mentor.name}, ${mentor.role}`}
                >
                  <Image
                    src={avatar}
                    unoptimized={usesMentorMediaSource(avatar)}
                    alt=""
                    fill
                    sizes="44px"
                  />
                </button>
              );
            })}
            {mentors.length > 5 && <span className={styles.extra}>+{mentors.length - 5}</span>}
          </div>
        </div>
        <div className={styles.footer}>
          <div className={styles.feeBlock}>
            <span className={styles.feeLabel}>{completed ? copy.batchStatus : copy.fee}</span>
            <strong className={styles.price}>
              {completed
                ? copy.completed
                : fee === undefined
                  ? copy.upcoming
                  : fee === 0
                    ? copy.free
                    : formatPoishaToBDT(fee).replace("৳", "BDT ")}
            </strong>
          </div>
          <Link prefetch={false} href={`/courses/${course.id}`} className={styles.action}>
            {completed ? copy.story : copy.explore}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function CourseFolio({ entries }: { entries: [Entry, Entry] }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("waiting");
  const [lead, setLead] = useState(0);
  const [mobile, setMobile] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [manualOverride, setManualOverride] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [arrivalReady, setArrivalReady] = useState(
    () => typeof document === "undefined" || !document.documentElement.dataset.lnaSectionArrival
  );
  const remaining = useRef(DURATION.blank);
  const lastPhase = useRef<Phase>("waiting");

  useEffect(() => {
    setHydrated(true);
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const resize = () => setMobile(window.innerWidth < 901);
    resize();
    setReduced(reducedMotion);
    if (reducedMotion) setPhase("hold");
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    const target = root.current;
    if (!target) return;
    if (!window.IntersectionObserver) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.42),
      { threshold: [0, 0.42] }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    const ready = () => setArrivalReady(true);
    window.addEventListener("lna:section-arrival-visible", ready);
    if (!document.documentElement.dataset.lnaSectionArrival) ready();
    return () => window.removeEventListener("lna:section-arrival-visible", ready);
  }, []);

  useEffect(() => {
    if (phase === "waiting" && visible && arrivalReady && !reduced) setPhase("blank");
  }, [phase, visible, arrivalReady, reduced]);

  useEffect(() => {
    if (phase === "hold") setManualOverride(false);
  }, [phase]);

  useEffect(() => {
    if (phase === "waiting" || reduced) return;
    if (lastPhase.current !== phase) {
      lastPhase.current = phase;
      remaining.current = DURATION[phase];
    }
    if ((engaged && !manualOverride) || !visible || !pageVisible) return;
    const started = Date.now();
    const timer = setTimeout(() => {
      remaining.current = 0;
      if (phase === "blank") setPhase("intro");
      if (phase === "intro") setPhase("compose");
      if (phase === "compose") setPhase("mentor");
      if (phase === "mentor") setPhase("avatars");
      if (phase === "avatars") setPhase("finish");
      if (phase === "finish") setPhase("hold");
      if (phase === "hold") setPhase("collapse");
      if (phase === "collapse") {
        setLead((current) => 1 - current);
        setPhase("shift");
      }
      if (phase === "shift") setPhase("intro");
    }, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - started));
    };
  }, [phase, engaged, manualOverride, visible, pageVisible, reduced]);

  const advance = () => {
    if (phase === "collapse" || phase === "shift") return;
    if (reduced) setLead((current) => 1 - current);
    else {
      setManualOverride(true);
      if (phase === "waiting" || phase === "blank") {
        setVisible(true);
        setArrivalReady(true);
        setPhase("intro");
      } else setPhase("collapse");
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
      return;
    event.preventDefault();
    advance();
  };
  const frozen = (engaged && !manualOverride) || !visible || !pageVisible;
  useEffect(() => {
    const animations = stage.current?.getAnimations?.({ subtree: true }) ?? [];
    for (const animation of animations) {
      if (frozen && animation.playState === "running") animation.pause();
      if (!frozen && animation.playState === "paused") animation.play();
    }
  }, [frozen, phase, lead]);
  return (
    <div
      ref={root}
      className={styles.folio}
      data-lead={lead}
      data-phase={phase}
      data-motion={reduced ? "off" : "on"}
      data-hydrated={hydrated}
      data-frozen={frozen}
      onKeyDown={onKeyDown}
    >
      <div className={styles.heading}>
        <h2 id="courses-heading">
          <span aria-hidden="true" />
          {copy.sectionTitle}
        </h2>
        <div className={styles.controls}>
          <button type="button" onClick={advance} aria-label={copy.previous}>
            <ArrowLeft size={25} aria-hidden="true" />
          </button>
          <button type="button" onClick={advance} aria-label={copy.next}>
            <ArrowRight size={25} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref={stage}
        className={styles.stage}
        onMouseEnter={() => setEngaged(true)}
        onMouseLeave={() => setEngaged(false)}
        onFocusCapture={() => setEngaged(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setEngaged(false);
        }}
      >
        {entries.map((entry, index) => (
          <FolioCard
            key={entry.course.id}
            entry={entry}
            position={index === lead ? 0 : 1}
            phase={phase}
            mobile={mobile}
            reduced={reduced}
          />
        ))}
      </div>
    </div>
  );
}
