"use client";

import { useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Building2, CalendarDays, UsersRound, type LucideIcon } from "lucide-react";
import type { Batch, Course, Mentor } from "@/lib/content";
import { formatPoishaToBDT } from "@/lib/money";
import campaign from "../../../content/home/mto-campaign.json";
import { courseShowcase as copy } from "@/lib/content/course-showcase";
import styles from "./course-showcase-carousel.module.css";

type Entry = { course: Course; batch?: Batch; mentors: Mentor[] };
type Fact = { label: string; Icon: LucideIcon };

const mtoPortraitOrder = ["syed", "anubhab", "manik", "salekeen", "hasib"] as const;
const mtoPortraits = mtoPortraitOrder.flatMap((id) => {
  const mentor = campaign.mentors.find((item) => item.id === id);
  return mentor ? [{ id, source: mentor.portrait }] : [];
});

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
    label: completed ? copy.completed : full ? "Batch full" : open ? "Applications open" : copy.upcoming,
  };
}

function courseFacts(entry: Entry): Fact[] {
  const { course, batch, mentors } = entry;
  if (course.id === "mto-readiness") {
    return [
      { label: `${campaign.sessionCount} · ${campaign.sessionDuration.replace(/^of /, "")}`, Icon: CalendarDays },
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
    <div className={styles.visual} data-mto={flagship || undefined} data-preview={preview || undefined}>
      {flagship ? (
        <>
          <Image
            src="/images/mto-campaign/teal-facets.webp"
            alt=""
            fill
            sizes={preview ? "160px" : "(max-width: 700px) 100vw, 800px"}
            className={styles.facets}
            unoptimized
          />
          <div className={styles.portraitLine} aria-hidden="true">
            {mtoPortraits.map((person) => (
              <div key={person.id} className={styles.portrait} data-mentor={person.id}>
                <Image
                  src={person.source}
                  alt=""
                  fill
                  sizes={preview ? "100px" : "(max-width: 700px) 24vw, 180px"}
                  unoptimized
                />
              </div>
            ))}
          </div>
        </>
      ) : imageSource ? (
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
  const [index, setIndex] = useState(0);
  const touch = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const current = entries[index];
  const next = entries[(index + 1) % entries.length];
  const { course, batch } = current;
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

  function navigate(direction: number) {
    setIndex((previous) => (previous + direction + entries.length) % entries.length);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    touch.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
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
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { touch.current = null; }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          navigate(event.key === "ArrowRight" ? 1 : -1);
        }}
      >
        <div className={styles.heroRow} key={course.id}>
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

        <div className={styles.detailsRow}>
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

      <div className={styles.pagination} aria-label="Carousel position">
        <p aria-live="polite" aria-atomic="true">
          <strong>{String(index + 1).padStart(2, "0")}</strong>
          <span> / {String(entries.length).padStart(2, "0")}</span>
        </p>
        <div className={styles.track} aria-hidden="true">
          <span style={{ width: `${((index + 1) / entries.length) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}
