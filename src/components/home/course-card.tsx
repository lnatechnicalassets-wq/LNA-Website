"use client";

import { usesMentorMediaSource } from "@/lib/mentor-media";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award, Check, Flame } from "lucide-react";
import type { Course, Batch, Mentor } from "@/lib/content";
import { isBatchStartDateComingSoon } from "@/lib/content/batches";
import { formatPoishaToBDT } from "@/lib/money";
import { getMentorAvatar } from "@/lib/mentors";
import { useMentorQuickView } from "./mentor-quick-view-context";

export interface CourseCardProps {
  course: Course;
  batch?: Batch;
  mentors?: Mentor[];
  priority?: boolean;
  onSelect?: (course: Course, batch?: Batch, mentors?: Mentor[]) => void;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatBatchStartDate(isoDate?: string): string | null {
  if (!isoDate) return null;
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number.parseInt(match[2], 10) - 1;
  const day = Number.parseInt(match[3], 10);
  const monthName = MONTH_NAMES[monthIdx];
  if (!monthName || Number.isNaN(day)) return isoDate;
  return `${monthName} ${day}, ${year}`;
}

function formatCompactVenue(rawVenue?: string): string {
  if (!rawVenue) return "Offline Campus";
  const parts = rawVenue
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 2) return parts.join(", ");
  return `${parts[0]}, ${parts[1]}`;
}

function formatMentorOrganizations(mentors: Mentor[]): string {
  const uniqueOrgs: string[] = [];
  for (const mentor of mentors) {
    const org = mentor.organization?.trim();
    if (org && !uniqueOrgs.includes(org)) {
      uniqueOrgs.push(org);
    }
  }
  if (uniqueOrgs.length === 0) return "Industry Practitioners";
  if (uniqueOrgs.length <= 2) return uniqueOrgs.join(" & ");
  return `${uniqueOrgs[0]}, ${uniqueOrgs[1]} & more`;
}

export function CourseCard({
  course,
  batch,
  mentors = [],
  priority: _priority = false,
  onSelect: _onSelect,
}: CourseCardProps) {
  const { openQuickView } = useMentorQuickView();

  const isCompleted = batch?.status === "completed" || (course.id === "irgp" && !batch);
  const isOpenForEnrollment = !isCompleted && batch?.status === "open_for_enrollment";

  // Financial calculation via integer poisha (Rule R5)
  const feePoisha = batch?.feePoisha;
  const discountFeePoisha = batch?.discountFeePoisha;
  const hasDiscount =
    feePoisha !== undefined && discountFeePoisha !== undefined && discountFeePoisha < feePoisha;
  const effectiveFeePoisha = discountFeePoisha ?? feePoisha;

  const remainingSeats =
    batch && batch.capacity !== null ? Math.max(0, batch.capacity - batch.enrolledCount) : null;
  const startDateComingSoon = isBatchStartDateComingSoon(batch);
  const formattedStartDate = startDateComingSoon ? null : formatBatchStartDate(batch?.startDate);
  const compactVenue = formatCompactVenue(course.venue || batch?.venue);
  const scheduleText = batch?.scheduleDescription || `${course.modules.length} Modules`;
  const outcomes = course.learningOutcomes.slice(0, 3);
  const courseHref = `/courses/${course.id}`;

  const visibleMentors = mentors.length > 5 ? mentors.slice(0, 4) : mentors;
  const hiddenMentorCount = Math.max(0, mentors.length - visibleMentors.length);

  let statusText = "Upcoming";

  if (isCompleted) {
    statusText = batch?.batchNumber ? `Completed · Batch ${batch.batchNumber}` : "Completed";
  } else if (isOpenForEnrollment) {
    if (remainingSeats !== null && remainingSeats <= 0) {
      statusText = "Batch Full";
    } else {
      statusText = batch?.batchNumber
        ? `Applications Open · Batch ${batch.batchNumber}`
        : "Applications Open";
    }
  } else if (batch?.batchNumber) {
    statusText = `Upcoming · Batch ${batch.batchNumber}`;
  }

  return (
    <article
      data-reveal-item
      data-testid="course-card"
      data-course-id={course.id}
      data-mentor-count={mentors.length}
      className={`group relative flex flex-col justify-between h-full w-full rounded-[22px] bg-surface-base border overflow-hidden transition-[border-color,box-shadow] duration-200 ${
        isOpenForEnrollment
          ? "border-[#A7F9EC]/90 shadow-[0_0_16px_rgba(134,248,228,0.2),-8px_-8px_20px_rgba(255,255,255,0.96),8px_10px_24px_rgba(8,75,90,0.12)] hover:border-[#78F5E1] hover:shadow-[0_0_24px_rgba(120,245,225,0.34),-8px_-8px_20px_rgba(255,255,255,0.98),10px_12px_26px_rgba(8,75,90,0.16)]"
          : "border-[#CBECE7]/85 shadow-[0_0_12px_rgba(134,248,228,0.14),-8px_-8px_20px_rgba(255,255,255,0.94),8px_10px_22px_rgba(8,75,90,0.09)] hover:border-[#78F5E1]/90 hover:shadow-[0_0_20px_rgba(120,245,225,0.26),-8px_-8px_20px_rgba(255,255,255,0.96),10px_12px_24px_rgba(8,75,90,0.13)]"
      }`}
    >
      {/* Primary Accessible Card Link */}
      <Link
        href={courseHref}
        prefetch={false}
        className="absolute inset-0 z-0 rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 cursor-pointer"
        aria-label={`View ${course.title} details`}
      />

      {/* Top Editorial Header Stage with Geometric Shape Illustration */}
      <div
        className={`relative z-10 overflow-hidden p-6 sm:p-7 pointer-events-none border-b border-[#A7F9EC]/25 text-white ${
          isOpenForEnrollment
            ? "bg-gradient-to-br from-[#032931] via-[#064A57] to-[#04333C]"
            : "bg-gradient-to-br from-[#0A4954] via-[#0E5E6C] to-[#073B44]"
        }`}
      >
        {/* Architectural Geometric Shape Illustration */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-4 h-36 w-36 opacity-25 transition-transform duration-500 ease-out group-hover:scale-110 group-hover:rotate-3 motion-reduce:transition-none"
        >
          {isOpenForEnrollment ? (
            <svg viewBox="0 0 140 140" fill="none" className="h-full w-full">
              <circle cx="88" cy="52" r="44" stroke="#A7F9EC" strokeWidth="1.5" strokeDasharray="4 4" />
              <rect
                x="52"
                y="62"
                width="16"
                height="44"
                rx="4"
                fill="#A7F9EC"
                fillOpacity="0.35"
              />
              <rect
                x="76"
                y="44"
                width="16"
                height="62"
                rx="4"
                fill="#FFC34A"
                fillOpacity="0.65"
              />
              <rect
                x="100"
                y="26"
                width="16"
                height="80"
                rx="4"
                fill="#FFC34A"
                fillOpacity="0.9"
              />
              <path
                d="M44 58L78 34L114 18"
                stroke="#FFC34A"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 140 140" fill="none" className="h-full w-full">
              <circle cx="84" cy="56" r="42" stroke="#6EE7B7" strokeWidth="1.5" />
              <circle cx="84" cy="56" r="28" stroke="#A7F9EC" strokeWidth="1.5" strokeDasharray="3 4" />
              <path
                d="M64 56L84 44L104 56L84 68L64 56Z"
                fill="#6EE7B7"
                fillOpacity="0.55"
                stroke="#A7F9EC"
                strokeWidth="1.5"
              />
              <path
                d="M72 64V80C72 84 77 88 84 88C91 88 96 84 96 80V64"
                stroke="#A7F9EC"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>

        {/* Top Row: Category, Status Badge & Editorial Index */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#A7F9EC]">
            {course.category}
          </span>
          <div className="flex items-center gap-3">
            {isOpenForEnrollment ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#FFC34A] via-[#FFD875] to-[#F5B027] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#03242A] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_4px_14px_rgba(255,195,74,0.32)]">
                <Flame className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                <span>{statusText}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#042930]/85 border border-[#6EE7B7]/50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#A7F9EC] shadow-[inset_0_1px_0_rgba(167,249,236,0.15)]">
                <Award className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" strokeWidth={2} aria-hidden="true" />
                <span>{statusText}</span>
              </span>
            )}
            <span
              className="text-[11px] font-bold tabular-nums tracking-[0.06em] text-[#A7F9EC]/75"
              aria-hidden="true"
            >
              {isOpenForEnrollment ? "01" : "02"}
            </span>
          </div>
        </div>

        {/* Title & Subtitle */}
        <h3
          className={`relative z-10 mt-4 text-2xl sm:text-[28px] font-sans font-bold tracking-[-0.038em] leading-[1.1] text-white transition-colors duration-200 ${
            isOpenForEnrollment ? "group-hover:text-[#FFC34A]" : "group-hover:text-[#A7F9EC]"
          }`}
        >
          {course.title}
        </h3>
        <p className="relative z-10 mt-2 text-sm font-medium leading-relaxed text-[#C5E2E5]">
          {course.subtitle || course.summary}
        </p>
      </div>

      {/* Structured Architectural Spec Grid (Neumorphic recessed cells) */}
      <dl className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-2.5 px-6 pt-5 pb-1 text-xs pointer-events-none">
        <div className="rounded-xl bg-surface-base px-3.5 py-2.5 border border-[#A7F9EC]/60 shadow-[inset_2px_2px_5px_rgba(8,75,90,0.06),inset_-2px_-2px_5px_rgba(255,255,255,0.9)]">
          <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#526E77]">
            Schedule
          </dt>
          <dd className="mt-1 font-bold text-[#172E35] leading-snug">{scheduleText}</dd>
        </div>

        {!isCompleted && (startDateComingSoon || formattedStartDate) && (
          <div className="rounded-xl bg-surface-base px-3.5 py-2.5 border border-[#A7F9EC]/60 shadow-[inset_2px_2px_5px_rgba(8,75,90,0.06),inset_-2px_-2px_5px_rgba(255,255,255,0.9)]">
            <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#526E77]">
              Intake
            </dt>
            <dd className="mt-1 font-bold text-[#086477] leading-snug">
              {startDateComingSoon ? "Coming Soon" : `Starts ${formattedStartDate}`}
            </dd>
          </div>
        )}

        <div
          className={`rounded-xl bg-surface-base px-3.5 py-2.5 border border-[#A7F9EC]/60 shadow-[inset_2px_2px_5px_rgba(8,75,90,0.06),inset_-2px_-2px_5px_rgba(255,255,255,0.9)] ${
            !isCompleted && (startDateComingSoon || formattedStartDate)
              ? "col-span-2 sm:col-span-1"
              : "col-span-1"
          }`}
          title={course.venue || batch?.venue}
        >
          <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#526E77]">
            Format
          </dt>
          <dd className="mt-1 font-bold text-[#172E35] truncate leading-snug">{compactVenue}</dd>
        </div>
      </dl>

      {/* Card Body */}
      <div className="relative z-10 flex-1 flex flex-col p-6 pointer-events-none">
        {/* Curriculum Outcomes */}
        {outcomes.length > 0 && (
          <ul className="space-y-2.5 text-xs sm:text-sm text-[#3D5A62] font-medium">
            {outcomes.map((outcome, idx) => (
              <li key={idx} className="flex items-start gap-2.5 leading-snug">
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E0F5F2] text-[#086477] mt-0.5"
                  aria-hidden="true"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                </span>
                <span>{outcome}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Labeled Mentor Strip (Always visible, 44px mobile touch targets) */}
        {mentors.length > 0 && (
          <div className="mt-auto pt-6">
            <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-text-primary">
                  {mentors.length} {mentors.length === 1 ? "Industry Mentor" : "Industry Mentors"}
                </p>
                <p className="text-xs text-text-secondary truncate max-w-[220px]">
                  {formatMentorOrganizations(mentors)}
                </p>
              </div>

              <div
                className="flex items-center -space-x-2"
                role="group"
                aria-label={`${course.title} mentors`}
              >
                {visibleMentors.map((mentor, idx) => {
                  const avatar = getMentorAvatar(mentor, idx);
                  return (
                    <button
                      key={mentor.id}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        openQuickView(mentor);
                      }}
                      className="relative z-20 w-11 h-11 rounded-full overflow-hidden bg-primary-50 ring-2 ring-surface-card shadow-xs cursor-pointer hover:scale-110 hover:z-30 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
                      aria-label={`View mentor profile: ${mentor.name}, ${mentor.role}`}
                      title={`${mentor.name} — ${mentor.role}`}
                    >
                      <Image
                        src={avatar}
                        unoptimized={usesMentorMediaSource(avatar)}
                        alt={mentor.name}
                        fill
                        sizes="44px"
                        className="lna-card-media object-cover object-top"
                      />
                    </button>
                  );
                })}
                {hiddenMentorCount > 0 && (
                  <span
                    className="relative z-10 inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-muted text-text-primary text-xs font-semibold ring-2 ring-surface-card"
                    aria-label={`${hiddenMentorCount} more mentors`}
                  >
                    +{hiddenMentorCount}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Footer */}
      <div className="relative z-10 px-6 py-4 bg-surface-base border-t border-[#D8EFEA] flex items-center justify-between gap-4 pointer-events-none">
        <div>
          {isCompleted ? (
            <>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#526E77]">
                Batch Milestone
              </span>
              <span className="text-base font-extrabold tracking-tight text-[#172E35]">
                {batch?.enrolledCount
                  ? `${batch.enrolledCount} Graduates · Batch ${batch.batchNumber}`
                  : "Completed Batch"}
              </span>
            </>
          ) : effectiveFeePoisha !== undefined ? (
            <>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#526E77]">
                Program Fee
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-[#086477]">
                  {effectiveFeePoisha === 0
                    ? "Free"
                    : formatPoishaToBDT(effectiveFeePoisha).replace("৳", "BDT ")}
                </span>
                {hasDiscount && feePoisha !== undefined && (
                  <span className="text-xs line-through text-[#526E77]">
                    {formatPoishaToBDT(feePoisha).replace("৳", "BDT ")}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#526E77]">
                Program Fee
              </span>
              <span className="text-base font-extrabold tracking-tight text-[#172E35]">
                Details Inside
              </span>
            </>
          )}
        </div>

        <span
          aria-hidden="true"
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 shrink-0 ${
            isCompleted
              ? "bg-surface-base border border-[#A7F9EC]/95 text-[#086477] shadow-[0_0_12px_rgba(134,248,228,0.24),-4px_-4px_10px_rgba(255,255,255,0.95),4px_4px_12px_rgba(8,75,90,0.12)] group-hover:border-[#78F5E1] group-hover:shadow-[0_0_18px_rgba(120,245,225,0.38),-5px_-5px_12px_rgba(255,255,255,0.98),6px_6px_14px_rgba(8,75,90,0.16)]"
              : "bg-[#086477] text-white shadow-[-4px_-4px_10px_rgba(255,255,255,0.85),5px_5px_14px_rgba(8,75,90,0.28),inset_0_1px_0_rgba(255,255,255,0.22)] group-hover:bg-[#06505F] group-hover:shadow-[-5px_-5px_12px_rgba(255,255,255,0.9),7px_7px_18px_rgba(8,75,90,0.36),inset_0_1px_0_rgba(255,255,255,0.26)]"
          }`}
        >
          <span>{isCompleted ? "Program Story" : "Explore Program"}</span>
          <ArrowRight
            className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
            strokeWidth={2}
          />
        </span>
      </div>
    </article>
  );
}
