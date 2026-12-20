"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Batch, Course, Mentor } from "@/lib/content";
import { formatPoishaToBDT } from "@/lib/money";
import campaign from "../../../content/home/mto-campaign.json";
import { courseShowcase as copy } from "@/lib/content/course-showcase";
import styles from "./course-showcase-carousel.module.css";

type Entry = { course: Course; batch?: Batch; mentors: Mentor[] };
type Fact = { label: string; Icon: LucideIcon };

const CAROUSEL_INTERVAL_MS = 3500;

function courseStatus(entry: Entry) {
  const { course, batch } = entry;
  const completed = batch?.status === "completed" || (course.id === "irgp" && !batch);
  const remaining =
    batch && batch.capacity !== null ? Math.max(0, batch.capacity - batch.enrolledCount) : null;
  const full = remaining === 0 && batch?.status === "open_for_enrollment";
  const open = !completed && !full && batch?.status === "open_for_enrollment";

  return {
    completed,
    open,
    label: completed
      ? copy.completed
      : full
        ? "Batch full"
        : open
          ? "Applications open"
          : copy.upcoming,
  };
}

function courseFacts(entry: Entry): Fact[] {
  const { course, batch, mentors } = entry;
  if (course.id === "mto-readiness") {
    return [
      {
        label: `${campaign.sessionCount} · ${campaign.sessionDuration.replace(/^of /, "")}`,
        Icon: CalendarDays,
      },
      { label: campaign.visits, Icon: Building2 },
      { label: `${mentors.length} ${copy.mentors.toLowerCase()}`, Icon: UsersRound },
    ];
  }
  return [
    { label: batch?.scheduleDescription || `${course.modules.length} modules`, Icon: CalendarDays },
    { label: `${course.modules.length} modules`, Icon: Building2 },
    { label: `${mentors.length} ${copy.mentors.toLowerCase()}`, Icon: UsersRound },
  ];
}

function CourseVisual({ entry, preview = false }: { entry: Entry; preview?: boolean }) {
  const flagship = entry.course.id === "mto-readiness";
  const imageSource = copy.artwork[entry.course.id as keyof typeof copy.artwork];

  return (
    <div
      className={styles.visual}
      data-mto={flagship || undefined}
      data-preview={preview || undefined}
    >
      {imageSource ? (
        <Image
          src={imageSource}
          alt=""
          fill
          sizes={preview ? "160px" : "(max-width: 700px) 100vw, 800px"}
          className={styles.courseImage}
        />
      ) : (
        <div className={styles.imageFallback} aria-hidden="true" />
      )}
    </div>
  );
}

export function CourseShowcaseCarousel({ entries }: { entries: [Entry, Entry] }) {
  const [slide, setSlide] = useState({ index: 0, direction: 1, turn: 0 });
  const { index, direction, turn } = slide;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touchActive, setTouchActive] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touch = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const current = entries[index];
  const next = entries[(index + 1) % entries.length];
  const { course, batch } = current;

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncVisibility = () => setPageVisible(!document.hidden);
    const syncMotion = () => setReducedMotion(preference?.matches ?? false);
    syncVisibility();
    syncMotion();
    document.addEventListener("visibilitychange", syncVisibility);
    preference?.addEventListener?.("change", syncMotion);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      preference?.removeEventListener?.("change", syncMotion);
    };
  }, []);

  useEffect(() => {
    if (hovered || focused || touchActive || !pageVisible || reducedMotion || entries.length < 2) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlide((previous) => ({
        index: (previous.index + 1) % entries.length,
        direction: 1,
        turn: previous.turn + 1,
      }));
    }, CAROUSEL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hovered, focused, touchActive, pageVisible, reducedMotion, entries.length]);
  const status = courseStatus(current);
  const baseFee = batch?.feePoisha;
  const reducedFee = batch?.discountFeePoisha;
  const discounted = baseFee !== undefined && reducedFee !== undefined && reducedFee < baseFee;
  const payable = discounted ? reducedFee : baseFee;
  const formattedFee =
    payable === undefined
      ? null
      : payable === 0
        ? copy.free
        : formatPoishaToBDT(payable).replace("৳", "BDT ");
  const heading = course.title;
  const summary =
    course.id === "mto-readiness"
      ? "Prepare for aptitude tests, case interviews and assessment centres."
      : course.subtitle || course.summary || course.description;

  function navigate(step: number) {
    setSlide((previous) => ({
      index: (previous.index + step + entries.length) % entries.length,
      direction: step >= 0 ? 1 : -1,
      turn: previous.turn + 1,
    }));
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    setTouchActive(true);
    touch.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    setTouchActive(false);
    const start = touch.current;
    touch.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      navigate(deltaX < 0 ? 1 : -1);
    }
  }

  return (
    <div className={styles.showcase}>
      <header className={styles.header}>
        <div className={styles.headingBlock}>
          <span className={styles.headingRule} aria-hidden="true" />
          <h2 id="courses-heading" className={styles.heading}>
            Courses &amp; <em>Programs</em>
          </h2>
        </div>
        <div className={styles.controls} aria-label="Program carousel controls">
          <button type="button" aria-label={copy.previous} onClick={() => navigate(-1)}>
            <ArrowLeft size={23} strokeWidth={1.7} aria-hidden="true" />
          </button>
          <p className={styles.counter} aria-live="polite" aria-atomic="true">
            <strong>{String(index + 1).padStart(2, "0")}</strong>
            <span> / {String(entries.length).padStart(2, "0")}</span>
          </p>
          <button type="button" aria-label={copy.next} onClick={() => navigate(1)}>
            <ArrowRight size={23} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div
        className={styles.carousel}
        role="region"
        aria-roledescription="carousel"
        aria-label="Featured LNA courses"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) setFocused(true);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          setTouchActive(false);
          touch.current = null;
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          navigate(event.key === "ArrowRight" ? 1 : -1);
        }}
      >
        <div
          className={styles.heroRow}
          key={course.id}
          data-direction={direction}
          data-animated={turn > 0 || undefined}
        >
          <div className={styles.copyColumn}>
            <span
              className={styles.status}
              data-status={status.open ? "open" : status.completed ? "completed" : "pending"}
            >
              {status.label}
            </span>
            <span className={styles.category}>{course.category}</span>
            <h3 className={styles.courseTitle}>{heading}</h3>
            <p className={styles.summary}>{summary}</p>
          </div>
          <div className={styles.mediaRail}>
            <div className={styles.primaryMedia}>
              <CourseVisual entry={current} />
            </div>
            <button
              type="button"
              className={styles.nextPeek}
              onClick={() => navigate(1)}
              aria-label={`View next program: ${next.course.title}`}
            >
              <CourseVisual entry={next} preview />
              <span className={styles.peekCategory}>{next.course.category}</span>
              <strong>{next.course.title}</strong>
            </button>
          </div>
        </div>

        <div
          className={styles.detailsRow}
          key={`${course.id}-details`}
          data-animated={turn > 0 || undefined}
        >
          <ul className={styles.facts} aria-label="Program at a glance">
            {courseFacts(current).map(({ label, Icon }, itemIndex) => (
              <li key={`${course.id}-${itemIndex}`}>
                <Icon size={25} strokeWidth={1.9} aria-hidden="true" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
          <div className={styles.feeAndAction}>
            <div className={styles.fee}>
              <strong>{status.completed ? copy.completed : formattedFee || copy.upcoming}</strong>
              {!status.completed && discounted && baseFee !== undefined && (
                <s>{formatPoishaToBDT(baseFee).replace("৳", "BDT ")}</s>
              )}
            </div>
            <Link href={`/courses/${course.id}`} prefetch={false} className={styles.action}>
              <span>{status.completed ? copy.story : copy.explore}</span>
              <ArrowRight size={22} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
