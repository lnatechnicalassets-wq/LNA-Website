"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { IBM_Plex_Sans } from "next/font/google";
import Link from "next/link";
import { AlertCircle, ArrowRight } from "lucide-react";
import {
  canBatchAcceptApplications,
  getBatchPayablePoisha,
  getBatchRemainingSeats,
  hasBatchDiscount,
  isBatchStartDateComingSoon,
  type Batch,
} from "@/lib/content/batches";
import type { Course, FaqItem, Mentor, Review } from "@/lib/content";
import type { CourseDefinition } from "@/lib/courses/course-definition";
import { formatPoishaToBDT } from "@/lib/money";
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

export interface SharedCourseDetailViewProps {
  definition: CourseDefinition;
  course: Course;
  batch?: Batch;
  eligibleBatches?: Batch[];
  mentors: Mentor[];
  stories?: Review[];
  faqs?: FaqItem[];
  submissionEnabled?: boolean;
  initialTab?: "overview" | "curriculum";
}

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-mto-num",
});

export function SharedCourseDetailView({
  definition,
  course,
  batch,
  eligibleBatches = [],
  mentors,
  stories = [],
  faqs = [],
  submissionEnabled = false,
  initialTab = "overview",
}: SharedCourseDetailViewProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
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
  }, []);

  const isCompleted = batch?.status === "completed";
  const choices = eligibleBatches.filter(
    (item) => item.courseId === course.id && canBatchAcceptApplications(item)
  );
  const multipleBatches = choices.length > 1;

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
  const formattedPayableFee =
    isCompleted && payablePoisha === 0
      ? "Completed"
      : multipleBatches
        ? minFee === maxFee
          ? formatBdt(minFee)
          : `${formatBdt(minFee)} to ${formatBdt(maxFee)}`
        : hasBatchFee
          ? formatBdt(payablePoisha)
          : "Fee announced soon";

  const remainingSeats = batch ? getBatchRemainingSeats(batch) : 0;
  const isBatchOpen = canBatchAcceptApplications(batch);
  const isBatchFull = Boolean(
    batch && batch.status === "open_for_enrollment" && remainingSeats <= 0
  );
  const canEnroll = Boolean(!isCompleted && submissionEnabled && isBatchOpen);
  const enrollmentHref = multipleBatches
    ? "#available-batches"
    : `/enroll?course=${course.id}&batch=${batch?.id || ""}`;
  const enrollmentLabel = multipleBatches ? "Choose a batch" : definition.hero.confirmActionLabel;

  const scheduleSummary = multipleBatches
    ? "Compare schedules in available batches"
    : batch?.scheduleDescription || definition.hero.scheduleFallback;

  const scrollToSection = useCallback(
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
    if (initialTab === "curriculum") scrollToSection("curriculum", "auto");
  }, [initialTab, scrollToSection]);

  const statusLabel = isCompleted
    ? definition.hero.completedActionLabel
    : isBatchFull
      ? "Batch Full"
      : !isBatchOpen
        ? batch?.status === "upcoming"
          ? "Upcoming Batch"
          : "Enrollment Closed"
        : !submissionEnabled
          ? "Online enrollment is coming soon"
          : "Open for Enrollment";

  const unavailableTitle = isCompleted
    ? definition.hero.completedActionLabel
    : isBatchFull
      ? "Batch Full"
      : !isBatchOpen
        ? batch?.status === "upcoming"
          ? "Upcoming Batch"
          : "Enrollment Closed"
        : "Online enrollment is coming soon";

  const unavailableDescription = isCompleted
    ? (definition.tuition.completedSummaryNote ?? "This batch has been completed.")
    : isBatchFull
      ? "All seats in this batch are currently confirmed or held. Check back for upcoming batches."
      : !isBatchOpen
        ? "This batch is not currently accepting online applications."
        : "Hosted bKash Checkout activates once production gateway verification completes.";

  const verifiedStories = filterVerifiedStories(stories);
  const verifiedFaqs = filterVerifiedFaqs(faqs);
  const hasStoriesSection = Boolean(
    definition.reviews && (verifiedStories.length > 0 || definition.reviews.allowDemoPreview)
  );
  const hasFaqSection = Boolean(
    definition.faq && (verifiedFaqs.length > 0 || definition.faq.fallback.length > 0)
  );
  const enabledNavigation = definition.navigation.filter((item) => {
    if (item.id === "stories") return hasStoriesSection;
    if (item.id === "faq") return hasFaqSection;
    return true;
  });

  const formattedDates =
    !multipleBatches && batch
      ? isBatchStartDateComingSoon(batch)
        ? definition.hero.datesPendingLabel
        : `${batch.startDate} to ${batch.endDate}`
      : undefined;

  return (
    <div
      ref={rootRef}
      data-course-page={course.id}
      data-mto-page="true"
      className={`w-full text-[#172E35] min-h-screen ${ibmPlexSans.variable} bg-[#F7F6F2] overflow-x-clip pb-24 sm:pb-0`}
    >
      <div className="max-w-7xl xl:max-w-340 mx-auto px-4 sm:px-6 lg:px-8">
        <CourseOverviewHero
          course={course}
          mentors={mentors}
          fee={formattedPayableFee}
          originalFee={hasDiscount ? formattedBaseFee : undefined}
          enrollmentOpen={canEnroll}
          heroConfig={definition.hero}
          status={
            canEnroll ? (
              <span>
                {!multipleBatches && batch?.batchNumber
                  ? definition.hero.batchLabel(batch.batchNumber)
                  : definition.hero.enrollmentOpenLabel}
              </span>
            ) : (
              <span data-testid="course-enrollment-status-pill">{statusLabel}</span>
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
              <div
                role="status"
                className="rounded-xl bg-[#F6FAFA] border border-[#C5DDE0] p-4 space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="h-4 w-4 text-[#086477] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-[#172E35]">
                      {unavailableTitle}
                    </p>
                    <p className="text-xs text-[#526E77] mt-0.5 leading-relaxed">
                      {unavailableDescription}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {!submissionEnabled && !isCompleted && (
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
            )
          }
          schedule={scheduleSummary}
          venue={multipleBatches ? "" : batch?.venue || course.venue}
          dates={formattedDates}
          onMeetMentors={() => scrollToSection("mentors")}
          onViewCurriculum={() => scrollToSection("curriculum")}
        />

        <CourseProgramGlance
          mentorCount={mentors.length}
          fee={formattedPayableFee}
          canEnroll={canEnroll}
          enrollmentHref={enrollmentHref}
          enrollmentLabel={multipleBatches ? "Choose batch" : "Enroll now"}
          glanceConfig={definition.glance}
          navigation={enabledNavigation}
        />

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

        <CourseMentorShowcase mentors={mentors} mentorsConfig={definition.mentors} />
        <MtoCurriculum config={definition.curriculum} />
        {definition.hasProcessSection && <MtoHowItWorks />}
        {definition.assessment && <MtoAssessment config={definition.assessment} />}
        {hasStoriesSection && definition.reviews && (
          <MtoIrgpReviews stories={verifiedStories} config={definition.reviews} />
        )}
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
          statusLabel={statusLabel}
          canEnroll={canEnroll}
          schedule={scheduleSummary}
          venue={multipleBatches ? "Varies by batch" : batch?.venue || course.venue}
          dates={formattedDates}
          remainingSeats={remainingSeats}
          hasCapacity={Boolean(batch && batch.capacity !== null)}
          enrollmentHref={enrollmentHref}
          unavailableTitle={unavailableTitle}
          unavailableDescription={unavailableDescription}
          config={definition.tuition}
        />
        {hasFaqSection && definition.faq && (
          <MtoEditorialFaq faqs={verifiedFaqs} courseId={course.id} config={definition.faq} />
        )}
      </div>
    </div>
  );
}
