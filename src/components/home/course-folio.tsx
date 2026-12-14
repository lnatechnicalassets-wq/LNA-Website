"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Compass } from "lucide-react";
import type { Batch, Course, Mentor } from "@/lib/content";
import { courseShowcase as copy } from "@/lib/content/course-showcase";
import { formatPoishaToBDT } from "@/lib/money";
import { getMentorAvatar } from "@/lib/mentors";
import { usesMentorMediaSource } from "@/lib/mentor-media";
import { useMentorQuickView } from "./mentor-quick-view-context";
import styles from "./course-folio.module.css";

type Entry = { course: Course; batch?: Batch; mentors: Mentor[] };

function FolioCard({ entry, featured }: { entry: Entry; featured: boolean }) {
  const { course, batch, mentors } = entry;
  const { openQuickView } = useMentorQuickView();
  const completed = batch?.status === "completed" || (course.id === "irgp" && !batch);
  const isOpen = !completed && batch?.status === "open_for_enrollment";
  const status = completed ? copy.completed : isOpen ? copy.open : copy.upcoming;

  const baseFee = batch?.feePoisha;
  const discountFee = batch?.discountFeePoisha;
  const hasDiscount =
    baseFee !== undefined && discountFee !== undefined && discountFee < baseFee;
  const effectiveFee = discountFee ?? baseFee;
  const art = copy.artwork[course.id as keyof typeof copy.artwork];
  const visibleMentors = mentors.slice(0, 5);
  const [visitCount, ...visitWords] = copy.visits.split(" ");
  const statNumber = course.id === "mto-readiness" ? visitCount : course.modules.length;
  const statLabel = course.id === "mto-readiness" ? visitWords.join(" ") : copy.modules;

  const uniqueOrgs: string[] = [];
  for (const mentor of mentors) {
    const org = mentor.organization?.trim();
    if (org && !uniqueOrgs.includes(org)) {
      uniqueOrgs.push(org);
    }
  }
  const orgSummary =
    uniqueOrgs.length > 2
      ? `${uniqueOrgs[0]} · ${uniqueOrgs[1]} +${uniqueOrgs.length - 2}`
      : uniqueOrgs.join(" · ");

  return (
    <article
      className={styles.card}
      data-featured={featured || undefined}
      data-completed={completed || undefined}
      data-course-id={course.id}
    >
      <div className={styles.media}>
        {art && (
          <Image
            src={art}
            alt=""
            fill
            sizes="(max-width: 900px) 100vw, 50vw"
            className={styles.mediaImage}
            priority={featured}
          />
        )}
        <div className={styles.mediaOverlay} aria-hidden="true" />
        <div className={styles.mediaBadges}>
          <span className={styles.kicker}>{course.category}</span>
          <span
            className={styles.statusBadge}
            data-tone={completed ? "completed" : isOpen ? "open" : "upcoming"}
          >
            {status}
          </span>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.titleBlock}>
          <h3 className={styles.title}>{course.title}</h3>
          <p className={styles.summary}>
            {course.id === "mto-readiness" && course.learningOutcomes.length > 0
              ? course.learningOutcomes.slice(0, 2).join(" · ")
              : course.subtitle || course.summary}
          </p>
        </div>

        <div className={styles.highlightRow}>
          <span className={styles.statPill}>
            <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
            <strong>{statNumber}</strong>
            <span>{statLabel}</span>
          </span>
          {batch?.scheduleDescription && !completed && (
            <span className={styles.schedulePill}>{batch.scheduleDescription}</span>
          )}
        </div>

        <div className={styles.mentorRow}>
          <div className={styles.mentorCopy}>
            <strong>
              {mentors.length} {copy.mentors}
            </strong>
            {orgSummary && <span>{orgSummary}</span>}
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
                    sizes="40px"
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
            <div className={styles.priceRow}>
              <strong className={styles.price}>
                {completed
                  ? copy.completed
                  : effectiveFee === undefined
                    ? copy.upcoming
                    : effectiveFee === 0
                      ? copy.free
                      : formatPoishaToBDT(effectiveFee).replace("৳", "BDT ")}
              </strong>
              {!completed && hasDiscount && baseFee !== undefined && (
                <s className={styles.originalPrice}>
                  {formatPoishaToBDT(baseFee).replace("৳", "BDT ")}
                </s>
              )}
            </div>
          </div>

          <Link
            prefetch={false}
            href={`/courses/${course.id}`}
            className={styles.action}
            data-tone={completed ? "completed" : "open"}
          >
            <span>{completed ? copy.story : copy.explore}</span>
            <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function CourseFolio({ entries }: { entries: [Entry, Entry] }) {
  const openCount = entries.filter(
    (entry) => entry.batch?.status === "open_for_enrollment"
  ).length;

  return (
    <div className={styles.folio}>
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.heading}>
        <div>
          <span className={styles.eyebrowBar} aria-hidden="true" />
          <h2 id="courses-heading" className={styles.headingTitle}>
            {copy.sectionTitle}
          </h2>
        </div>
        {openCount > 0 && (
          <span className={styles.headingBadge}>
            <Compass size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>
              {openCount} {openCount === 1 ? "Program Open" : "Programs Open"}
            </span>
          </span>
        )}
      </header>

      <div className={styles.grid}>
        {entries.map((entry, index) => (
          <FolioCard
            key={entry.course.id}
            entry={entry}
            featured={index === 0}
          />
        ))}
      </div>
    </div>
  );
}
