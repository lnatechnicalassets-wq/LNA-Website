"use client";

import { usesMentorMediaSource } from "@/lib/mentor-media";
import React, { useEffect, useState, useRef, useCallback, useLayoutEffect } from "react";
import { IBM_Plex_Sans } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Layers,
  Users,
  Award,
  CheckCircle2,
  BookOpen,
  Settings,
  RefreshCw,
  Plus,
  Minus,
  ArrowRight,
  Building,
  AlertCircle,
} from "lucide-react";
import {
  canBatchAcceptApplications,
  getBatchPayablePoisha,
  getBatchRemainingSeats,
  hasBatchDiscount,
  isBatchStartDateComingSoon,
  type Batch,
} from "@/lib/content/batches";
import type { Course, FaqItem, Mentor, Review } from "@/lib/content";
import { formatPoishaToBDT } from "@/lib/money";
import { getMentorAvatar, getMentorCompanyLogo } from "@/lib/mentors";
import { OfficialCompanyLogo } from "@/components/home/company-logo";
import { getCourseDefinition } from "@/lib/courses/registry";
import { SharedCourseDetailView } from "./shared-course-detail-view";
import { CourseOverviewHero } from "./course-overview-hero";
import { CourseProgramGlance } from "./course-program-glance";
import { CourseMentorShowcase } from "./course-mentor-showcase";
import { MtoCurriculum } from "./mto-curriculum";
import { MtoHowItWorks } from "./mto-how-it-works";
import { MtoAssessment } from "./mto-assessment";
import { filterVerifiedStories } from "./mto-success-stories";
import { MtoIrgpReviews } from "./mto-irgp-reviews";
import { MtoTuitionBand } from "./mto-tuition-band";
import { filterVerifiedFaqs } from "./mto-faq-section";
import { MtoEditorialFaq } from "./mto-editorial-faq";
import { courseDetailHeroCopy } from "@/lib/content/course-detail-hero";

export interface CourseDetailViewProps {
  course: Course;
  batch?: Batch;
  eligibleBatches?: Batch[];
  mentors: Mentor[];
  stories?: Review[];
  faqs?: FaqItem[];
  submissionEnabled?: boolean;
  initialTab?: "overview" | "curriculum";
}

type TabType = "overview" | "curriculum" | "mentors";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-mto-num",
});

const COURSE_TABS: Array<{ id: TabType; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "curriculum", label: "Curriculum" },
  { id: "mentors", label: "Mentors" },
];

export function CourseDetailView({
  course,
  batch,
  eligibleBatches = [],
  mentors,
  stories = [],
  faqs = [],
  submissionEnabled = false,
  initialTab = "overview",
}: CourseDetailViewProps) {
  const definition = getCourseDefinition(course.id);
  if (definition) {
    return (
      <SharedCourseDetailView
        definition={definition}
        course={course}
        batch={batch}
        eligibleBatches={eligibleBatches}
        mentors={mentors}
        stories={stories}
        faqs={faqs}
        submissionEnabled={submissionEnabled}
        initialTab={initialTab}
      />
    );
  }

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    "0": true, // first module open by default
  });
  const mtoRootRef = useRef<HTMLDivElement | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<TabType, HTMLButtonElement | null>>({
    overview: null,
    curriculum: null,
    mentors: null,
  });

  const isMto = course.id === "mto-readiness" || course.id === "mto";
  useEffect(() => {
    if (!isMto) return;
    const root = mtoRootRef.current;
    if (!root || typeof window.IntersectionObserver !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const sections = Array.from(root.querySelectorAll("section[id]")) as HTMLElement[];
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target as HTMLElement;
          observer.unobserve(target);
          if (typeof target.animate === "function") {
            target.animate(
              [
                { opacity: 0.72, transform: "translate3d(0, 10px, 0)" },
                { opacity: 1, transform: "translate3d(0, 0, 0)" },
              ],
              { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
            );
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -4% 0px" }
    );

    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [isMto]);
  const isIrgp = course.id === "irgp";
  const isCompleted = batch?.status === "completed" || (isIrgp && !batch);
  const hasProgramShowcase = isMto || isIrgp;
  const choices = eligibleBatches.filter(
    (item) => item.courseId === course.id && canBatchAcceptApplications(item)
  );
  const multipleBatches = choices.length > 1;

  // Financial calculations via integer poisha aligned with server start_enrollment() (Rule R5)
  const formatBdt = (poisha: number) =>
    poisha === 0 ? "Free" : formatPoishaToBDT(poisha).replace("৳", "BDT ");

  const hasBatchFee = batch !== undefined;
  const baseFeePoisha = batch?.feePoisha ?? 0;
  const payablePoisha = batch ? getBatchPayablePoisha(batch) : 0;
  const hasDiscount = !multipleBatches && batch ? hasBatchDiscount(batch) : false;
  const formattedBaseFee = formatBdt(baseFeePoisha);
  const fees = choices.map(getBatchPayablePoisha);
  const minFee = multipleBatches ? Math.min(...fees) : payablePoisha;
  const maxFee = multipleBatches ? Math.max(...fees) : payablePoisha;
  const formattedPayableFee = multipleBatches
    ? minFee === maxFee
      ? formatBdt(minFee)
      : `${formatBdt(minFee)} to ${formatBdt(maxFee)}`
    : hasBatchFee
      ? formatBdt(payablePoisha)
      : "Fee announced soon";

  // Batch & checkout availability gates
  const remainingSeats = batch ? getBatchRemainingSeats(batch) : 0;
  const isBatchOpen = canBatchAcceptApplications(batch);
  const isBatchFull = Boolean(
    batch && batch.status === "open_for_enrollment" && remainingSeats <= 0
  );
  const canEnroll = Boolean(!isCompleted && submissionEnabled && isBatchOpen);
  const enrollmentHref = multipleBatches
    ? "#available-batches"
    : `/enroll?course=${course.id}&batch=${batch?.id || ""}`;
  const enrollmentLabel = multipleBatches
    ? "Choose a batch"
    : isMto
      ? courseDetailHeroCopy.confirmToday
      : `Enroll in ${course.title}`;

  const scheduleSummary = multipleBatches
    ? "Compare schedules in available batches"
    : batch?.scheduleDescription ||
      (isMto ? "16 sessions · 1.5h each" : isIrgp ? "10 focus areas" : "Schedule announced soon");
  const mentorCountLabel =
    mentors.length > 0
      ? `${mentors.length} industry mentor${mentors.length === 1 ? "" : "s"}`
      : isMto
        ? "5 industry mentors"
        : isIrgp
          ? "8 industry mentors"
          : "Mentors announced soon";

  const toggleModule = (id: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const switchTabAndFocus = (nextTab: TabType, shouldScroll = false) => {
    setActiveTab(nextTab);
    if (shouldScroll && tabListRef.current) {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      tabListRef.current.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
    requestAnimationFrame(() => {
      tabRefs.current[nextTab]?.focus();
    });
  };

  const scrollToMtoSection = useCallback(
    (target: "curriculum" | "mentors", behavior: ScrollBehavior = "smooth") => {
      const section = document.getElementById(`course-${target}`);
      if (!section) return;
      const headerBottom = Math.max(
        0,
        document.querySelector<HTMLElement>(".lna-public-header")?.getBoundingClientRect().bottom ??
          0
      );
      const courseNavHeight =
        document
          .querySelector<HTMLElement>('[data-testid="course-sticky-nav"]')
          ?.getBoundingClientRect().height ?? 0;
      window.scrollTo({
        top: Math.max(
          0,
          window.scrollY + section.getBoundingClientRect().top - headerBottom - courseNavHeight - 12
        ),
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : behavior,
      });
    },
    []
  );

  useLayoutEffect(() => {
    if (isMto && initialTab === "curriculum") scrollToMtoSection("curriculum", "auto");
  }, [isMto, initialTab, scrollToMtoSection]);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") {
      nextIdx = (currentIdx + 1) % COURSE_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIdx = (currentIdx - 1 + COURSE_TABS.length) % COURSE_TABS.length;
    } else if (event.key === "Home") {
      nextIdx = 0;
    } else if (event.key === "End") {
      nextIdx = COURSE_TABS.length - 1;
    }

    if (nextIdx !== null) {
      event.preventDefault();
      const targetTab = COURSE_TABS[nextIdx].id;
      setActiveTab(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  const availabilityBadge = (() => {
    if (isCompleted) {
      return {
        label: isIrgp ? "Completed Program · IRGP" : "Completed Batch",
        className: "bg-[#E8F3F5] text-[#086477] border-[#086477]/25",
      };
    }
    if (isBatchFull) {
      return {
        label: "Batch Full",
        className: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
      };
    }
    if (!isBatchOpen) {
      return {
        label: batch?.status === "upcoming" ? "Upcoming Batch" : "Enrollment Closed",
        className: "bg-[#F0F5F6] text-[#3D5A62] border-[#C5DDE0]",
      };
    }
    if (!submissionEnabled) {
      return {
        label: "Online enrollment is coming soon",
        className: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
      };
    }
    return {
      label: "Open for Enrollment",
      className: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
    };
  })();

  const renderUnavailableEnrollmentNotice = (variant: "mobile" | "desktop") => {
    const title = isBatchFull
      ? "Batch Full"
      : !isBatchOpen
        ? batch?.status === "upcoming"
          ? "Upcoming Batch"
          : "Enrollment Closed"
        : "Online enrollment is coming soon";

    const description = isBatchFull
      ? "All seats in this batch are currently confirmed or held. Check back for upcoming batches."
      : !isBatchOpen
        ? "This batch is not currently accepting online applications."
        : "Hosted bKash Checkout activates once production gateway verification completes.";

    return (
      <div
        role="status"
        data-testid={variant === "desktop" ? "course-enrollment-unavailable" : undefined}
        className="rounded-xl bg-[#F6FAFA] border border-[#C5DDE0] p-4 space-y-2.5"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-[#92400E] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs sm:text-sm font-bold text-[#172E35]">{title}</p>
            <p className="text-xs text-[#526E77] mt-0.5 leading-relaxed">{description}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {!submissionEnabled && (
            <Link
              href="/status"
              className="inline-flex items-center min-h-[44px] px-1 text-xs font-semibold text-[#086477] underline underline-offset-2 hover:text-[#064654] rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
            >
              Check application status
            </Link>
          )}
          <Link
            href="/#courses"
            className="inline-flex items-center min-h-[44px] px-1 text-xs font-semibold text-[#086477] underline underline-offset-2 hover:text-[#064654] rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
          >
            Explore programs
          </Link>
        </div>
      </div>
    );
  };

  const renderSummaryCard = (variant: "mobile" | "desktop") => {
    const isDesktop = variant === "desktop";

    return (
      <div className="bg-white rounded-2xl border border-[#E5ECEE] p-6 sm:p-7 shadow-xs">
        {isIrgp && isCompleted ? (
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#526E77] block">
              PROGRAM STATUS
            </span>
            <p className="text-2xl font-bold font-serif text-[#086477] my-2">Completed Batch</p>

            <div className="space-y-2.5 text-xs sm:text-[13px] text-[#526E77] my-4">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#086477] shrink-0" aria-hidden="true" />
                <span>10 focus areas</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#086477] shrink-0" aria-hidden="true" />
                <span>{mentorCountLabel}</span>
              </div>
              {isDesktop && (
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#086477] shrink-0" aria-hidden="true" />
                  <span>100% completed batch</span>
                </div>
              )}
            </div>

            <Link
              href="/#reviews"
              className="w-full min-h-[44px] text-center py-3.5 px-4 rounded-xl bg-[#086477] hover:bg-[#064654] text-white font-bold text-xs shadow-xs inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
            >
              <span>Explore Learner Reviews</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            {isDesktop && (
              <>
                <div className="w-full h-px bg-[#E5ECEE] my-6" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172E35] mb-3">
                  Program at a glance
                </h3>
                <div className="space-y-3 text-xs text-[#526E77]">
                  <div>
                    <span className="font-semibold text-[#172E35] block">Format</span>
                    <span>Comprehensive Graduate Readiness</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#172E35] block">Focus</span>
                    <span>Cross-sector functional literacy</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#172E35] block">Faculty</span>
                    <span>8 senior corporate directors</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#172E35] block">Outcome</span>
                    <span>Practical readiness for corporate roles</span>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#526E77]">
                {hasDiscount ? "PROGRAM FEE · DISCOUNTED" : "PROGRAM FEE"}
              </span>
              {canEnroll && !multipleBatches && batch?.batchNumber && (
                <span className="text-[11px] font-semibold text-[#166534] bg-[#DCFCE7] border border-[#BBF7D0] px-2 py-0.5 rounded-full">
                  Batch {batch.batchNumber}
                </span>
              )}
            </div>

            <div className="my-2 flex flex-wrap items-baseline gap-2.5">
              {hasDiscount && (
                <span className="text-base sm:text-lg font-semibold line-through text-[#526E77]">
                  <span className="sr-only">Original fee: </span>
                  {formattedBaseFee}
                </span>
              )}
              <p
                data-testid={isDesktop && !isMto ? "course-payable-fee" : undefined}
                className="text-3xl font-extrabold text-[#172E35]"
              >
                {formattedPayableFee}
              </p>
            </div>

            {hasDiscount && (
              <p className="text-xs font-semibold text-[#086477] mb-3">
                Batch discount applied ({batch?.name})
              </p>
            )}

            <div className="space-y-2.5 text-xs sm:text-[13px] text-[#526E77] my-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#086477] shrink-0" aria-hidden="true" />
                <span>{scheduleSummary}</span>
              </div>
              <div className="flex items-center gap-2">
                <Building className="h-4 w-4 text-[#086477] shrink-0" aria-hidden="true" />
                <span>{batch?.venue || course.venue}</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#086477] shrink-0" aria-hidden="true" />
                <span>{mentorCountLabel}</span>
              </div>
            </div>

            {canEnroll ? (
              <Link
                href={enrollmentHref}
                className="w-full min-h-[44px] py-3.5 px-4 rounded-xl bg-[#086477] hover:bg-[#064654] text-white font-bold text-xs sm:text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
              >
                <span>{enrollmentLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              renderUnavailableEnrollmentNotice(variant)
            )}

            {isDesktop && (
              <>
                <div className="w-full h-px bg-[#E5ECEE] my-6" />

                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172E35] mb-3">
                  Program at a glance
                </h3>
                <div className="space-y-3 text-xs text-[#526E77]">
                  <div className="flex items-start gap-2">
                    <Calendar
                      className="h-4 w-4 text-[#086477] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-semibold text-[#172E35] block">Format</span>
                      <span>Live, batch-based offline learning</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Building
                      className="h-4 w-4 text-[#086477] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-semibold text-[#172E35] block">Focus</span>
                      <span>{course.category}</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Layers className="h-4 w-4 text-[#086477] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <span className="font-semibold text-[#172E35] block">Curriculum</span>
                      <span>{course.learningOutcomes.length} practical capability areas</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Award className="h-4 w-4 text-[#086477] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <span className="font-semibold text-[#172E35] block">Batch Status</span>
                      <span>{availabilityBadge.label}</span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  const verifiedStories = isMto ? filterVerifiedStories(stories) : [];
  const verifiedFaqs = isMto ? filterVerifiedFaqs(faqs) : [];
  const formattedDates =
    !multipleBatches && batch
      ? isBatchStartDateComingSoon(batch)
        ? courseDetailHeroCopy.datesPending
        : `${batch.startDate} to ${batch.endDate}`
      : undefined;
  const unavailableTitle = isBatchFull
    ? "Batch Full"
    : !isBatchOpen
      ? batch?.status === "upcoming"
        ? "Upcoming Batch"
        : "Enrollment Closed"
      : "Online enrollment is coming soon";
  const unavailableDescription = isBatchFull
    ? "All seats in this batch are currently confirmed or held. Check back for upcoming batches."
    : !isBatchOpen
      ? "This batch is not currently accepting online applications."
      : "Hosted bKash Checkout activates once production gateway verification completes.";

  return (
    <div
      ref={mtoRootRef}
      data-mto-page={isMto ? "true" : undefined}
      className={`w-full text-[#172E35] min-h-screen ${isMto ? `${ibmPlexSans.variable} bg-[#F7F6F2] overflow-x-clip pb-24 sm:pb-0` : "bg-[#F6FAFA] py-8 sm:py-10 lg:py-12"}`}
    >
      <div className="max-w-7xl xl:max-w-340 mx-auto px-4 sm:px-6 lg:px-8">
        {/* ============================================================ */}
        {/* 1. COMPACT COURSE INTRODUCTION (Title, Subtitle, CTA)         */}
        {/* ============================================================ */}
        {isMto ? (
          <CourseOverviewHero
            course={course}
            mentors={mentors}
            fee={formattedPayableFee}
            originalFee={hasDiscount ? formattedBaseFee : undefined}
            enrollmentOpen={canEnroll}
            status={
              canEnroll ? (
                <span>
                  {!multipleBatches && batch?.batchNumber
                    ? courseDetailHeroCopy.batchEnrollment(batch.batchNumber)
                    : courseDetailHeroCopy.enrollmentOpen}
                </span>
              ) : (
                <span data-testid="course-enrollment-status-pill">{availabilityBadge.label}</span>
              )
            }
            enrollment={
              canEnroll ? (
                <Link
                  href={enrollmentHref}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#087AA9] px-5 py-3 text-sm font-bold text-white hover:bg-[#046783] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087AA9]"
                >
                  <span>{enrollmentLabel}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              ) : (
                renderUnavailableEnrollmentNotice("mobile")
              )
            }
            schedule={scheduleSummary}
            venue={multipleBatches ? "" : batch?.venue || course.venue}
            dates={
              !multipleBatches && batch
                ? isBatchStartDateComingSoon(batch)
                  ? courseDetailHeroCopy.datesPending
                  : `${batch.startDate} to ${batch.endDate}`
                : undefined
            }
            onMeetMentors={() => scrollToMtoSection("mentors")}
            onViewCurriculum={() => scrollToMtoSection("curriculum")}
          />
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6 pb-2">
            <div className="flex flex-col items-start">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#086477] mb-1">
                {course.category}
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-serif font-bold tracking-tight text-[#172E35] leading-tight">
                {course.title}
              </h1>
              <p className="text-sm sm:text-base text-[#526E77] mt-1 font-sans">
                {course.subtitle || course.summary}
              </p>
            </div>

            <div className="shrink-0">
              {canEnroll ? (
                !isMto && (
                  <Link
                    href={enrollmentHref}
                    className="min-h-[44px] rounded-full px-6 py-2.5 bg-[#086477] hover:bg-[#064654] text-white font-semibold text-xs sm:text-sm shadow-sm transition-colors duration-200 inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
                  >
                    <span>{enrollmentLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )
              ) : (
                <span
                  data-testid="course-enrollment-status-pill"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold tracking-wider uppercase border shadow-2xs ${availabilityBadge.className}`}
                >
                  <span>{availabilityBadge.label}</span>
                </span>
              )}
            </div>
          </div>
        )}

        {isMto && (
          <CourseProgramGlance
            mentorCount={mentors.length}
            fee={formattedPayableFee}
            canEnroll={canEnroll}
            enrollmentHref={enrollmentHref}
            enrollmentLabel={multipleBatches ? "Choose batch" : "Enroll now"}
          />
        )}

        {canEnroll && multipleBatches && (
          <section
            id="available-batches"
            aria-labelledby="available-batches-title"
            className="mt-6 scroll-mt-24 rounded-2xl border border-[#C5E2E5] bg-white p-4 sm:p-6"
          >
            <h2 id="available-batches-title" className="text-xl font-bold text-[#172E35]">
              Available batches
            </h2>
            <p className="mt-1 text-sm text-[#526E77]">
              Compare the dates, schedule, venue and fee before choosing your batch.
            </p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {choices.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#C5E2E5] p-4"
                >
                  <h3 className="font-semibold text-[#172E35]">{item.name}</h3>
                  <dl className="space-y-2 text-sm text-[#526E77]">
                    <div>
                      <dt className="font-medium">Dates</dt>
                      <dd>
                        {isBatchStartDateComingSoon(item)
                          ? "Dates to be announced"
                          : `${item.startDate} to ${item.endDate}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Schedule</dt>
                      <dd>{item.scheduleDescription}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Venue</dt>
                      <dd>{item.venue}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">Payable fee</dt>
                      <dd className="font-semibold text-[#172E35]">
                        {hasBatchDiscount(item) && (
                          <span className="mr-2 font-normal line-through text-[#526E77]">
                            {formatBdt(item.feePoisha)}
                          </span>
                        )}
                        {formatBdt(getBatchPayablePoisha(item))}
                      </dd>
                    </div>
                  </dl>
                  <Link
                    href={`/enroll?course=${course.id}&batch=${item.id}`}
                    className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg bg-[#086477] px-4 py-2 text-center text-sm font-semibold text-white hover:bg-[#064654] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
                  >
                    Select {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ============================================================ */}
        {/* 2. PROGRAM BANNER AND KEY FACTS                              */}
        {/* ============================================================ */}
        {!isMto && (
          <>
            <div className="my-6 bg-white rounded-xl border border-[#E5ECEE] shadow-2xs p-4 sm:p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x divide-[#E5ECEE]">
                {isIrgp ? (
                  <>
                    <div className="flex items-center gap-3 lg:pr-6">
                      <Layers className="h-5 w-5 text-[#086477] shrink-0" aria-hidden="true" />
                      <span className="text-xs sm:text-sm font-bold text-[#172E35]">
                        10 focus areas
                      </span>
                    </div>
                    <div className="flex items-center gap-3 lg:px-6">
                      <Users className="h-5 w-5 text-[#086477] shrink-0" aria-hidden="true" />
                      <span className="text-xs sm:text-sm font-bold text-[#172E35]">
                        {mentorCountLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 lg:px-6">
                      <CheckCircle2
                        className="h-5 w-5 text-[#086477] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-xs sm:text-sm font-bold text-[#172E35]">
                        100% completed batch
                      </span>
                    </div>
                    <div className="flex items-center gap-3 lg:pl-6">
                      <Award className="h-5 w-5 text-[#086477] shrink-0" aria-hidden="true" />
                      <span className="text-xs sm:text-sm font-bold text-[#172E35]">
                        Placement support
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-3 lg:pr-6">
                      <Calendar className="h-5 w-5 text-primary-800 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-bold">{scheduleSummary}</span>
                    </div>
                    <div className="flex items-center gap-3 lg:px-6">
                      <Building className="h-5 w-5 text-primary-800 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-bold">{batch?.venue || course.venue}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        )}

        {/* ============================================================ */}
        {/* MOBILE / TABLET ONLY: Course Summary Card Placed Before Tabs */}
        {/* ============================================================ */}
        {!isMto && <div className="block lg:hidden mb-8">{renderSummaryCard("mobile")}</div>}

        {/* ============================================================ */}
        {/* 4. COURSE DETAILS AND SUMMARY                               */}
        {/* ============================================================ */}
        {isMto && (
          <>
            <CourseMentorShowcase mentors={mentors} />
            <MtoCurriculum />
            <MtoHowItWorks />
            <MtoAssessment />
            <MtoIrgpReviews stories={verifiedStories} />
            <MtoTuitionBand
              fee={formattedPayableFee}
              originalFee={hasDiscount ? formattedBaseFee : undefined}
              hasDiscount={hasDiscount}
              hasBatchFee={hasBatchFee}
              isFreeBatch={payablePoisha === 0}
              baseFeePoisha={baseFeePoisha}
              payablePoisha={payablePoisha}
              occupiedSeats={batch?.enrolledCount}
              capacity={batch?.capacity}
              batchName={batch?.name}
              batchNumber={batch?.batchNumber}
              multipleBatches={multipleBatches}
              statusLabel={availabilityBadge.label}
              canEnroll={canEnroll}
              schedule={scheduleSummary}
              venue={multipleBatches ? "Varies by batch" : batch?.venue || course.venue}
              dates={formattedDates}
              remainingSeats={remainingSeats}
              hasCapacity={Boolean(batch && batch.capacity !== null)}
              enrollmentHref={enrollmentHref}
              unavailableTitle={unavailableTitle}
              unavailableDescription={unavailableDescription}
            />
            <MtoEditorialFaq faqs={verifiedFaqs} courseId={course.id} />
          </>
        )}
        {!isMto && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* ========================================================== */}
            {/* LEFT COLUMN: TABS (Overview, Curriculum, Mentors)          */}
            {/* ========================================================== */}
            <div
              className={`min-w-0 ${isMto && activeTab === "curriculum" ? "lg:col-span-12" : "lg:col-span-8"} bg-white rounded-2xl border border-[#E5ECEE] p-4 sm:p-8 shadow-xs`}
            >
              {/* Accessible Tab List */}
              <div
                ref={tabListRef}
                id="course-tabs"
                role="tablist"
                aria-label="Course details navigation"
                className="flex items-center gap-2 overflow-x-auto border-b border-[#E5ECEE] pb-3 pt-1 px-1 mb-6 scroll-mt-24"
              >
                {COURSE_TABS.map((tab, idx) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[tab.id] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`tab-${tab.id}`}
                      aria-selected={isSelected}
                      aria-controls={`panel-${tab.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`min-h-[44px] px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477] ${
                        isSelected
                          ? "bg-[#D9EDF0] text-[#086477] font-bold border border-[#A4D1D6] shadow-2xs"
                          : "text-[#526E77] hover:text-[#172E35] hover:bg-[#F6FAFA]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* TAB PANEL 1: OVERVIEW */}
              {activeTab === "overview" && (
                <div
                  role="tabpanel"
                  id="panel-overview"
                  aria-labelledby="tab-overview"
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-2xl sm:text-[26px] font-serif font-bold text-[#172E35] tracking-tight">
                      {isMto
                        ? "Learning built around practice."
                        : isIrgp
                          ? "Comprehensive industry readiness."
                          : "Course overview"}
                    </h2>
                    <p className="mt-3 text-xs sm:text-sm text-[#526E77] leading-relaxed">
                      {course.description}
                    </p>
                  </div>

                  {hasProgramShowcase && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div className="p-4 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE]">
                        <h3 className="font-bold text-sm text-[#172E35]">
                          {isMto ? "Career Readiness" : "Functional Literacy"}
                        </h3>
                        <p className="text-xs text-[#526E77] mt-1.5 leading-relaxed">
                          {isMto
                            ? "Build the professional, analytical, and communication capabilities expected in MTO roles."
                            : "Master core cross-sector industry operations, governance, and business models."}
                        </p>
                      </div>
                      <div className="p-4 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE]">
                        <h3 className="font-bold text-sm text-[#172E35]">
                          {isMto ? "Leadership Growth" : "Executive Mentorship"}
                        </h3>
                        <p className="text-xs text-[#526E77] mt-1.5 leading-relaxed">
                          {isMto
                            ? "Develop problem-solving, collaboration, and people leadership for an early career in management."
                            : "Engage in practical projects supervised directly by senior corporate directors and executives."}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="w-full h-px bg-[#E5ECEE] my-6" />

                  {/* What you will work on */}
                  <div>
                    <h3 className="text-lg sm:text-xl font-serif font-bold text-[#172E35] mb-4">
                      What you will work on
                    </h3>
                    <div className="space-y-3">
                      {course.learningOutcomes.map((outcome, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 p-3 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE]"
                        >
                          <div className="w-6 h-6 rounded-full bg-[#E0F3F5] text-[#086477] font-bold text-xs flex items-center justify-center shrink-0">
                            {idx + 1}
                          </div>
                          <span className="text-xs sm:text-[13px] font-semibold text-[#172E35] flex-1">
                            {outcome}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="w-full h-px bg-[#E5ECEE] my-6" />

                  {/* Who this program is for */}
                  <div>
                    <h3 className="text-lg sm:text-xl font-serif font-bold text-[#172E35] mb-3">
                      Who this program is for
                    </h3>
                    <ul className="space-y-2 text-xs sm:text-sm text-[#526E77] list-disc list-inside">
                      {course.targetAudience.map((item, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="w-full h-px bg-[#E5ECEE] my-6" />

                  {/* How the learning is structured */}
                  <div>
                    <h3 className="text-lg sm:text-xl font-serif font-bold text-[#172E35] mb-4">
                      How the learning is structured
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="p-4 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE] flex flex-col items-start">
                        <div className="w-8 h-8 rounded-lg bg-[#E0F3F5] text-[#086477] flex items-center justify-center mb-2.5">
                          <BookOpen className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <h4 className="font-bold text-xs sm:text-sm text-[#172E35]">Learn</h4>
                        <p className="text-[11.5px] sm:text-xs text-[#526E77] mt-1 leading-relaxed">
                          Build essential concepts and practical framework tools.
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE] flex flex-col items-start">
                        <div className="w-8 h-8 rounded-lg bg-[#E0F3F5] text-[#086477] flex items-center justify-center mb-2.5">
                          <Settings className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <h4 className="font-bold text-xs sm:text-sm text-[#172E35]">Apply</h4>
                        <p className="text-[11.5px] sm:text-xs text-[#526E77] mt-1 leading-relaxed">
                          Use the learning in realistic hands-on cases and tasks.
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE] flex flex-col items-start">
                        <div className="w-8 h-8 rounded-lg bg-[#E0F3F5] text-[#086477] flex items-center justify-center mb-2.5">
                          <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <h4 className="font-bold text-xs sm:text-sm text-[#172E35]">Reflect</h4>
                        <p className="text-[11.5px] sm:text-xs text-[#526E77] mt-1 leading-relaxed">
                          Review your progress and identify areas for rapid growth.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => switchTabAndFocus("curriculum", true)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-lg text-xs sm:text-sm font-bold text-[#086477] hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
                    >
                      <span>Explore the learning plan</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB PANEL 2: CURRICULUM */}
              {activeTab === "curriculum" && (
                <div
                  role="tabpanel"
                  id="panel-curriculum"
                  aria-labelledby="tab-curriculum"
                  className={isMto ? "" : "space-y-6"}
                >
                  {isMto ? (
                    <MtoCurriculum />
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E5ECEE] pb-3">
                        <div>
                          <h2 className="text-2xl font-serif font-bold text-[#172E35]">
                            Your learning plan
                          </h2>
                          <div className="flex items-center gap-1.5 text-xs text-[#526E77] mt-1">
                            <Clock className="h-3.5 w-3.5 text-[#086477]" aria-hidden="true" />
                            <span>
                              {isIrgp ? `10 focus areas · ${mentorCountLabel}` : scheduleSummary}
                            </span>
                          </div>
                        </div>
                        {hasProgramShowcase && (
                          <span className="text-[11px] sm:text-xs text-[#526E77] italic">
                            Approved curriculum structure
                          </span>
                        )}
                      </div>

                      {/* Modules Accordion List */}
                      <div className="space-y-3">
                        {course.modules.length > 0 ? (
                          course.modules.map((mod, idx) => {
                            const isExpanded = Boolean(expandedModules[String(idx)]);
                            const triggerId = `module-trigger-${mod.id}`;
                            const panelId = `module-panel-${mod.id}`;

                            return (
                              <div
                                key={mod.id}
                                className="rounded-xl border border-[#E5ECEE] bg-white shadow-2xs"
                              >
                                <button
                                  type="button"
                                  id={triggerId}
                                  onClick={() => toggleModule(String(idx))}
                                  aria-expanded={isExpanded}
                                  aria-controls={panelId}
                                  className={`w-full min-h-[44px] p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F6FAFA] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477] ${
                                    isExpanded ? "rounded-t-xl" : "rounded-xl"
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="font-bold text-xs sm:text-sm text-[#086477]">
                                      {String(idx + 1).padStart(2, "0")}
                                    </span>
                                    <span className="w-px h-4 bg-[#E5ECEE]" aria-hidden="true" />
                                    <span className="font-bold text-xs sm:text-sm text-[#172E35]">
                                      {mod.title}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-[11px] sm:text-xs text-[#526E77] bg-[#F6FAFA] px-2.5 py-0.5 rounded-md border border-[#E5ECEE]">
                                      {mod.duration}
                                    </span>
                                    {isExpanded ? (
                                      <Minus
                                        className="h-4 w-4 text-[#086477]"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Plus className="h-4 w-4 text-[#526E77]" aria-hidden="true" />
                                    )}
                                  </div>
                                </button>

                                {isExpanded && (
                                  <div
                                    id={panelId}
                                    role="region"
                                    aria-labelledby={triggerId}
                                    className="p-4 rounded-b-xl bg-[#EAF5F7] border-t border-[#D5E5E8] space-y-2"
                                  >
                                    {mod.topics.map((topic, tIdx) => (
                                      <div
                                        key={tIdx}
                                        className="flex items-center gap-2 text-xs text-[#172E35]"
                                      >
                                        <Clock
                                          className="h-3.5 w-3.5 text-[#086477] shrink-0"
                                          aria-hidden="true"
                                        />
                                        <span className="font-medium">{topic}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <div className="p-6 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE] text-center text-xs text-[#526E77]">
                            Detailed curriculum will be published soon.
                          </div>
                        )}
                      </div>

                      {hasProgramShowcase && (
                        <div className="pt-4 border-t border-[#E5ECEE]">
                          <h3 className="text-base sm:text-lg font-serif font-bold text-[#172E35] mb-3">
                            A session at a glance
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE]">
                            <div>
                              <h4 className="font-bold text-xs text-[#172E35]">Concept</h4>
                              <p className="text-[11px] text-[#526E77] mt-1 leading-relaxed">
                                A focused input on a key idea (e.g. core responsibilities &amp;
                                frameworks).
                              </p>
                            </div>
                            <div className="sm:border-l sm:border-[#E5ECEE] sm:pl-3 pt-2 sm:pt-0">
                              <h4 className="font-bold text-xs text-[#172E35]">Practice</h4>
                              <p className="text-[11px] text-[#526E77] mt-1 leading-relaxed">
                                A hands-on activity to apply the concept (e.g. case analysis or
                                mini-task).
                              </p>
                            </div>
                            <div className="sm:border-l sm:border-[#E5ECEE] sm:pl-3 pt-2 sm:pt-0">
                              <h4 className="font-bold text-xs text-[#172E35]">Discussion</h4>
                              <p className="text-[11px] text-[#526E77] mt-1 leading-relaxed">
                                A guided discussion to share perspectives and learn from executive
                                faculty.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => switchTabAndFocus("mentors", true)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-lg text-xs sm:text-sm font-bold text-[#086477] hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
                        >
                          <span>Meet the mentors behind the program</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB PANEL 3: MENTORS */}
              {activeTab === "mentors" && (
                <div
                  role="tabpanel"
                  id="panel-mentors"
                  aria-labelledby="tab-mentors"
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-2xl font-serif font-bold text-[#172E35]">
                      Industry experience. Practical guidance.
                    </h2>
                    <p className="text-xs sm:text-sm text-[#526E77] mt-1">
                      Meet the {mentors.length} mentors connected to this program.
                    </p>
                  </div>

                  {/* Mentors List */}
                  <div className="space-y-3">
                    {mentors.map((mentor, idx) => {
                      const avatarSrc = getMentorAvatar(mentor, idx);
                      const initials = getInitials(mentor.name);
                      const companyLogo = getMentorCompanyLogo(mentor);

                      return (
                        <div
                          key={mentor.id}
                          className="p-4 sm:p-5 rounded-xl bg-[#F6FAFA] border border-[#E5ECEE] flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#086477]/40 transition-colors"
                        >
                          <div className="flex items-center gap-3.5">
                            {avatarSrc ? (
                              <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-white border border-[#D5E5E8] shrink-0">
                                <Image
                                  src={avatarSrc}
                                  unoptimized={usesMentorMediaSource(avatarSrc)}
                                  alt={mentor.name}
                                  fill
                                  sizes="48px"
                                  className="object-cover object-top"
                                />
                              </div>
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-[#E0F3F5] text-[#086477] font-bold text-sm flex items-center justify-center shrink-0 border border-[#BCE1E5]">
                                {initials}
                              </div>
                            )}

                            <div className="min-w-0">
                              <h3 className="text-sm sm:text-base font-bold text-[#172E35]">
                                {mentor.name}
                              </h3>
                              <p className="text-xs text-[#526E77] mt-0.5 leading-snug">
                                {mentor.role}
                              </p>
                            </div>
                          </div>

                          {companyLogo && (
                            <div className="flex items-center sm:border-l sm:border-[#E5ECEE] sm:pl-4 shrink-0">
                              <OfficialCompanyLogo
                                src={companyLogo.src}
                                alt={companyLogo.alt}
                                size="modal"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-4 border-t border-[#E5ECEE]">
                    <h3 className="text-base sm:text-lg font-serif font-bold text-[#172E35]">
                      Learn through industry perspectives
                    </h3>
                    <p className="text-xs text-[#526E77] mt-1 leading-relaxed">
                      The program brings mentor perspectives into practical learning and career
                      preparation.
                    </p>
                    <button
                      type="button"
                      onClick={() => switchTabAndFocus("curriculum", true)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 mt-2 rounded-lg text-xs sm:text-sm font-bold text-[#086477] hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
                    >
                      <span>View the curriculum</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ========================================================== */}
            {/* RIGHT COLUMN: STICKY COURSE SUMMARY CARD (Desktop)         */}
            {/* ========================================================== */}
            {(!isMto || activeTab !== "curriculum") && (
              <div className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24 space-y-6">
                {renderSummaryCard("desktop")}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 5. PRE-FOOTER "YOUR NEXT STEP STARTS HERE." BANNER            */}
        {/* ============================================================ */}
        {!isMto && (
          <div className="my-12 rounded-2xl bg-[#E2F0F2] border border-[#BCE1E5] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#172E35]">
                Your next step starts here.
              </h2>
              <p className="text-xs sm:text-sm text-[#526E77] mt-1">
                Explore professional offline programs guided by senior corporate executives.
              </p>
            </div>

            <Link
              href="/#courses"
              className="shrink-0 min-h-[44px] px-6 py-3 rounded-xl bg-[#086477] hover:bg-[#064654] text-white font-bold text-xs sm:text-sm shadow-xs inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477]"
            >
              <span>Explore our programs</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
