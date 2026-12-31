"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertCircle, ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { Batch, Course } from "@/lib/content";
import { OfficialCompanyLogo } from "@/components/home/company-logo";
import { courseHeroPortraitFrames } from "@/lib/content/course-detail-hero";
import { getMentorCompanyLogo } from "@/lib/mentors";
import { usesMentorMediaSource } from "@/lib/mentor-media";
import {
  computeDiscountSummary,
  formatBdtLabel,
  formatDhakaCutoffDayMonth,
  formatDhakaDayMonthTime,
  formatDhakaOfferEndDate,
  getCountdownParts,
  type PaymentOptionCode,
  type QuotedPaymentOption,
  type ResolvedBatchPricing,
} from "@/lib/enrollment/pricing";
import styles from "./enrollment-view.module.css";

const MENTOR_SLIDE_INTERVAL_MS = 3000;

function WhatsAppIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={styles.whatsappIcon}
    >
      <path
        d="M20.5 11.5A8.5 8.5 0 0 1 8.1 19l-4.6 1.5 1.5-4.4A8.5 8.5 0 1 1 20.5 11.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.6 9.3c.2-.4.5-.5.8-.5h.6c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.6l-.5.6c-.1.1-.1.3 0 .5a6.6 6.6 0 0 0 2.9 2.6c.2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5v.6c0 .4-.3.8-.7 1-.7.3-1.6.4-2.8-.1a9.8 9.8 0 0 1-5-4.7c-.5-1.1-.4-2-.1-2.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

function CompactMentorSlide({ mentor }: { mentor: AdmissionsMentorCard }) {
  const [failed, setFailed] = useState(false);
  const frame = courseHeroPortraitFrames[mentor.id];
  const calibrated = Boolean(
    frame && mentor.portraitSrc && frame.sources.includes(mentor.portraitSrc)
  );
  const logo = getMentorCompanyLogo(
    frame ? { id: mentor.id, organization: mentor.organization } : mentor
  );

  return (
    <article className={styles.mentorSlideCard} aria-label={mentor.name}>
      <div className={styles.mentorSlidePhoto}>
        {!mentor.portraitSrc || failed ? (
          <span className={styles.mentorSlideInitials} aria-hidden="true">
            {mentor.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </span>
        ) : calibrated && frame ? (
          <div
            className={styles.mentorPortraitCanvas}
            style={{ aspectRatio: `${frame.crop[2]} / ${frame.crop[3]}` }}
          >
            <Image
              src={mentor.portraitSrc}
              alt=""
              width={frame.sourceWidth}
              height={frame.sourceHeight}
              loading="eager"
              sizes="242px"
              unoptimized={usesMentorMediaSource(mentor.portraitSrc)}
              className={styles.mentorNormalizedImage}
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
            loading="eager"
            sizes="242px"
            unoptimized={usesMentorMediaSource(mentor.portraitSrc)}
            className={styles.mentorFallbackImage}
            onError={() => setFailed(true)}
          />
        )}
      </div>

      <div className={styles.mentorSlideIdentity}>
        <span className={styles.mentorSlideLabel}>Industry mentor</span>
        <h3 className={styles.mentorSlideName}>{mentor.name}</h3>
        {mentor.role && <p className={styles.mentorSlideRole}>{mentor.role}</p>}
        {Boolean(logo || mentor.organization) && (
          <div className={styles.mentorSlideEmployer}>
            {logo && (
              <span className={styles.mentorEmployerLogo}>
                <OfficialCompanyLogo src={logo.src} alt="" size="card" />
              </span>
            )}
            <span className={styles.mentorSlideOrg}>{mentor.organization}</span>
          </div>
        )}
      </div>
    </article>
  );
}

export interface AdmissionsMentorCard {
  id: string;
  name: string;
  role: string;
  organization: string;
  portraitSrc: string;
}

export interface EligibleIntakeItem {
  course: Course;
  batch: Batch;
  shortCourseTitle: string;
  intakeLabel: string;
}

export interface PaymentOptionStepProps {
  selectedCourse: Course | null;
  selectedBatch: Batch | null;
  shortCourseTitle: string;
  intakeLabel: string;
  eligibleIntakes: readonly EligibleIntakeItem[];
  showIntakePicker: boolean;
  onToggleIntakePicker: () => void;
  onSelectIntake: (courseId: string, batchId: string) => void;
  resolvedPricing: ResolvedBatchPricing | null;
  selectedOptionCode?: PaymentOptionCode | null;
  nowMs?: number;
  isRefreshingPricing?: boolean;
  mentors: readonly AdmissionsMentorCard[];
  programStats: ReadonlyArray<{ value: string; label: string }>;
  supportWhatsappHref?: string | null;
  unavailableMessage: string | null;
  submitError?: string | null;
  canSubmitOnline: boolean;
  submissionClosedMessage: string | null;
  onChooseOption: (option: PaymentOptionCode) => void;
}

function formatOptionTitle(option: QuotedPaymentOption): string {
  switch (option.option) {
    case "booking":
      return option.pricingTier === "early_bird" ? "Early-bird Booking" : "Booking deposit";
    case "full_payment":
      return "Full Payment";
    case "installment":
      return "Installment plan";
    case "free":
      return "Free registration";
  }
}

function formatOptionAction(option: PaymentOptionCode): string {
  switch (option) {
    case "booking":
      return "Book your seat";
    case "full_payment":
      return "Pay in full";
    case "installment":
      return "Choose installment";
    case "free":
      return "Choose free registration";
  }
}

export function PaymentOptionStep({
  selectedCourse,
  selectedBatch,
  shortCourseTitle,
  intakeLabel,
  eligibleIntakes,
  showIntakePicker,
  onToggleIntakePicker,
  onSelectIntake,
  resolvedPricing,
  selectedOptionCode = null,
  nowMs = Date.now(),
  isRefreshingPricing = false,
  mentors,
  programStats,
  supportWhatsappHref = null,
  unavailableMessage,
  submitError,
  canSubmitOnline,
  submissionClosedMessage,
  onChooseOption,
}: PaymentOptionStepProps) {
  const hasMultipleIntakes = eligibleIntakes.length > 1;
  const needsSelection = !selectedCourse || !selectedBatch || showIntakePicker;
  const cutoffDayMonth = formatDhakaCutoffDayMonth(resolvedPricing?.earlyBirdEndsAt);
  const offerEndDate = formatDhakaOfferEndDate(resolvedPricing?.earlyBirdEndsAt);
  const countdown =
    resolvedPricing?.isEarlyBirdActive && resolvedPricing.earlyBirdEndsAt
      ? getCountdownParts(resolvedPricing.earlyBirdEndsAt, nowMs)
      : null;
  const showEarlyBirdCountdown = Boolean(
    resolvedPricing?.isEarlyBirdActive &&
      resolvedPricing.earlyBirdEndsAt &&
      countdown &&
      !countdown.expired &&
      !isRefreshingPricing
  );

  const mentorSectionRef = useRef<HTMLElement>(null);
  const mentorCount = mentors.length;
  const [activeMentorIndex, setActiveMentorIndex] = useState(0);
  const [mentorHovered, setMentorHovered] = useState(false);
  const [mentorFocusWithin, setMentorFocusWithin] = useState(false);
  const [mentorReducedMotion, setMentorReducedMotion] = useState(false);
  const [mentorInView, setMentorInView] = useState(true);
  const [mentorDocVisible, setMentorDocVisible] = useState(true);
  const [mentorAnnouncement, setMentorAnnouncement] = useState("");
  const currentMentorIndex = mentorCount > 0 ? activeMentorIndex % mentorCount : 0;
  const canRotateMentors = mentorCount > 1;
  const mentorsPlaying =
    canRotateMentors &&
    !mentorHovered &&
    !mentorFocusWithin &&
    !mentorReducedMotion &&
    mentorInView &&
    mentorDocVisible;

  useEffect(() => {
    const motion =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    const syncMotion = () => setMentorReducedMotion(Boolean(motion?.matches));
    const syncVisibility = () => setMentorDocVisible(document.visibilityState !== "hidden");
    syncMotion();
    syncVisibility();
    motion?.addEventListener?.("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => setMentorInView(entry.isIntersecting), {
            threshold: 0.08,
          });
    if (mentorSectionRef.current) observer?.observe(mentorSectionRef.current);
    return () => {
      motion?.removeEventListener?.("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!mentorsPlaying) return;
    const timer = window.setTimeout(() => {
      setActiveMentorIndex((curr) => (curr + 1) % mentorCount);
    }, MENTOR_SLIDE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [currentMentorIndex, mentorCount, mentorsPlaying]);

  const stepMentor = (delta: number) => {
    if (mentorCount <= 1) return;
    const next = (((currentMentorIndex + delta) % mentorCount) + mentorCount) % mentorCount;
    setActiveMentorIndex(next);
    setMentorAnnouncement(`Showing mentor ${next + 1} of ${mentorCount}: ${mentors[next].name}`);
  };

  return (
    <div className={styles.container}>
      <div className={styles.pageBody}>
        {/* Combined course & intake bar */}
        <div className={styles.contextStrip}>
          <div className={styles.contextTitle}>
            {selectedCourse && selectedBatch ? (
              <>
                <strong>{shortCourseTitle}</strong> / {intakeLabel}
              </>
            ) : (
              <strong>Choose a course and intake to begin</strong>
            )}
          </div>
          {(hasMultipleIntakes || !selectedCourse || !selectedBatch) && (
            <button
              type="button"
              onClick={onToggleIntakePicker}
              className={styles.inlineActionLink}
            >
              {showIntakePicker ? "Hide intakes" : "Change intake"}
            </button>
          )}
        </div>

        {needsSelection && (
          <section aria-label="Available course intakes" className={styles.intakePicker}>
            <h2 className="text-base font-medium text-[#111216]">Select program intake</h2>
            {eligibleIntakes.length === 0 ? (
              <p className="mt-2 text-sm text-[#666A73]">
                No upcoming intakes are currently open for online enrollment.
              </p>
            ) : (
              <div className={styles.intakeGrid}>
                {eligibleIntakes.map((item) => {
                  const isSelected =
                    item.course.id === selectedCourse?.id && item.batch.id === selectedBatch?.id;
                  return (
                    <button
                      key={`${item.course.id}:${item.batch.id}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectIntake(item.course.id, item.batch.id)}
                      className={`${styles.intakeCard} ${isSelected ? styles.intakeCardActive : ""}`}
                    >
                      <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold text-[#111216]">
                        <span>
                          {item.shortCourseTitle} / {item.intakeLabel}
                        </span>
                        {isSelected && <span className={styles.intakeSelectedTag}>Selected</span>}
                      </span>
                      <span className="text-xs text-[#666A73]">
                        {item.batch.scheduleDescription}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {unavailableMessage && (
          <div role="status" className={styles.warningBanner}>
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{unavailableMessage}</span>
          </div>
        )}

        {submitError && (
          <div role="alert" className={styles.alertBanner}>
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {submissionClosedMessage && (
          <div role="status" className={styles.warningBanner}>
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{submissionClosedMessage}</span>
          </div>
        )}

        {selectedCourse && selectedBatch && resolvedPricing && (
          <>
            <div className={styles.screenOneGrid}>
              {/* Main Column (~63%): Eyebrow, H1, Countdown & Vibrant Payment Option Cards */}
              <div className={styles.mainColumn}>
                <p className={styles.pageEyebrow}>Enrollment &amp; Payment</p>
                <h1 className={styles.pageTitle}>
                  Choose how you <em className={styles.serifAccent}>pay.</em>
                </h1>

                {isRefreshingPricing ? (
                  <p role="status" className={styles.refreshNotice}>
                    Confirming current pricing before continuing…
                  </p>
                ) : showEarlyBirdCountdown && countdown ? (
                  <div
                    className={styles.countdownSection}
                    aria-label={`Early-bird offer ends ${offerEndDate}`}
                  >
                    <p className={styles.countdownTitle}>Early-bird offer ends in</p>
                    <div className={styles.countdownRow} aria-live="off">
                      <div className={styles.countdownUnit}>
                        <span
                          data-testid="countdown-days"
                          className={`${styles.countdownDigits} ${styles.numerals}`}
                        >
                          {countdown.days}
                        </span>
                        <span className={styles.countdownLabel}>Days</span>
                      </div>
                      <span className={styles.countdownSep} aria-hidden="true">
                        :
                      </span>
                      <div className={styles.countdownUnit}>
                        <span
                          data-testid="countdown-hours"
                          className={`${styles.countdownDigits} ${styles.numerals}`}
                        >
                          {countdown.hours}
                        </span>
                        <span className={styles.countdownLabel}>Hours</span>
                      </div>
                      <span className={styles.countdownSep} aria-hidden="true">
                        :
                      </span>
                      <div className={styles.countdownUnit}>
                        <span
                          data-testid="countdown-minutes"
                          className={`${styles.countdownDigits} ${styles.numerals}`}
                        >
                          {countdown.minutes}
                        </span>
                        <span className={styles.countdownLabel}>Minutes</span>
                      </div>
                      <span className={styles.countdownSep} aria-hidden="true">
                        :
                      </span>
                      <div className={styles.countdownUnit}>
                        <span
                          data-testid="countdown-seconds"
                          className={`${styles.countdownDigits} ${styles.numerals}`}
                        >
                          {countdown.seconds}
                        </span>
                        <span className={styles.countdownLabel}>Seconds</span>
                      </div>
                    </div>
                    <p className={styles.countdownExpiry}>
                      Offer ends: <strong className={styles.numerals}>{offerEndDate}.</strong>
                    </p>
                  </div>
                ) : (
                  <p className={styles.pageLead}>
                    Select your payment option below to complete your enrollment.
                  </p>
                )}

                <div className={styles.passList}>
                  {resolvedPricing.options.map((opt) => {
                    const tone =
                      opt.option === "booking" || opt.option === "free"
                        ? "teal"
                        : opt.option === "full_payment"
                          ? "ocean"
                          : "orange";
                    const canProceed = canSubmitOnline && opt.liveCheckoutAllowed;
                    const discount = resolvedPricing.isEarlyBirdActive
                      ? computeDiscountSummary(resolvedPricing.regularFeePoisha, opt.totalFeePoisha)
                      : { hasDiscount: false, savingsPoisha: 0n, discountPercent: 0n };
                    const showDiscount = !isRefreshingPricing && discount.hasDiscount;

                    return (
                      <article
                        key={opt.option}
                        className={styles.passCard}
                        data-tone={tone}
                        data-selected={selectedOptionCode === opt.option ? "true" : undefined}
                        data-unavailable={!canProceed ? "true" : undefined}
                      >
                        <div className={styles.passPricePanel} data-tone={tone}>
                          <p className={styles.passPayNow}>Pay today</p>
                          {opt.option === "full_payment" && showDiscount && (
                            <p
                              className={`${styles.passPanelStrike} ${styles.numerals}`}
                              aria-label={`Regular fee ${formatBdtLabel(resolvedPricing.regularFeePoisha)}`}
                            >
                              {formatBdtLabel(resolvedPricing.regularFeePoisha)}
                            </p>
                          )}
                          <p className={`${styles.passAmount} ${styles.numerals}`}>
                            {opt.payTodayPoisha === 0n
                              ? "Free"
                              : formatBdtLabel(opt.payTodayPoisha)}
                          </p>
                          {opt.option === "booking" && (
                            <p className={styles.passPanelSub}>Booking payment</p>
                          )}
                        </div>

                        <div className={styles.passInfoPanel}>
                          <div className={styles.passHeadingRow}>
                            <h2 className={styles.passHeading}>{formatOptionTitle(opt)}</h2>
                            {showDiscount && (
                              <span className={`${styles.savingsBadge} ${styles.numerals}`}>
                                {`Save ${formatBdtLabel(discount.savingsPoisha)}`}
                              </span>
                            )}
                          </div>

                          <p className={styles.passSupportingText}>
                            {opt.option === "booking"
                              ? "Book now, pay the rest later."
                              : opt.option === "full_payment"
                                ? "One-time payment for the full course."
                                : opt.option === "installment"
                                  ? "Split tuition into scheduled payments."
                                  : "No tuition fee is required for this registration."}
                          </p>

                          <dl className={styles.feeLedger}>
                            {opt.option !== "full_payment" && (
                              <div className={styles.feeLedgerRow}>
                                <dt>Course fee</dt>
                                <dd className={styles.numerals}>
                                  {showDiscount ? (
                                    <span className={styles.discountedPricePair}>
                                      <s
                                        className={styles.strikeFee}
                                        aria-label={`Original fee ${formatBdtLabel(resolvedPricing.regularFeePoisha)}`}
                                      >
                                        {formatBdtLabel(resolvedPricing.regularFeePoisha)}
                                      </s>
                                      <span>{formatBdtLabel(opt.totalFeePoisha)}</span>
                                    </span>
                                  ) : (
                                    formatBdtLabel(opt.totalFeePoisha)
                                  )}
                                </dd>
                              </div>
                            )}

                            <div className={styles.feeLedgerRow}>
                              <dt>Remaining balance</dt>
                              <dd className={styles.numerals}>
                                {opt.remainingBalancePoisha === 0n
                                  ? "No remaining balance."
                                  : formatBdtLabel(opt.remainingBalancePoisha)}
                              </dd>
                            </div>
                          </dl>

                          <div className={styles.passNotesGroup}>
                            {opt.option === "booking" && (
                              <>
                                {showDiscount && cutoffDayMonth && (
                                  <p className={styles.passDeadlineLine}>
                                    Book before{" "}
                                    <span className={styles.numerals}>{cutoffDayMonth}</span> to
                                    secure your discount.
                                  </p>
                                )}
                                {opt.liveCheckoutAllowed && opt.balanceDueAt && (
                                  <p className={styles.passNote}>
                                    Pay the remaining balance before{" "}
                                    <strong className={styles.numerals}>
                                      {formatDhakaDayMonthTime(opt.balanceDueAt)}.
                                    </strong>
                                  </p>
                                )}
                                {opt.liveCheckoutAllowed && !opt.balanceDueAt && (
                                  <p className={styles.passNote}>
                                    Counts toward your course fee. Balance due date: to be
                                    confirmed.
                                  </p>
                                )}
                              </>
                            )}

                            {opt.option === "full_payment" && showDiscount && cutoffDayMonth && (
                              <p className={styles.passDeadlineLine}>
                                Pay before <span className={styles.numerals}>{cutoffDayMonth}</span>{" "}
                                to enjoy the discount.
                              </p>
                            )}

                            {opt.option === "installment" && opt.balanceDueAt && (
                              <p className={styles.passNote}>
                                Counts toward your course fee. Remaining balance due before{" "}
                                <strong className={styles.numerals}>
                                  {formatDhakaDayMonthTime(opt.balanceDueAt)}.
                                </strong>
                              </p>
                            )}
                          </div>

                          {!opt.liveCheckoutAllowed && (
                            <p className={styles.unavailableNote}>
                              Booking reservation is temporarily unavailable while the balance
                              schedule is being finalized. Full payment is open below.
                            </p>
                          )}

                          <div className={styles.passActionWrap}>
                            {canProceed ? (
                              <button
                                type="button"
                                disabled={isRefreshingPricing}
                                onClick={() => onChooseOption(opt.option)}
                                className={styles.primaryBtn}
                              >
                                <span>{formatOptionAction(opt.option)}</span>
                                <ArrowRight size={17} aria-hidden="true" />
                              </button>
                            ) : (
                              <span className={styles.unavailableBadge}>
                                {!opt.liveCheckoutAllowed
                                  ? "Currently unavailable"
                                  : "Enrollment closed"}
                              </span>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {resolvedPricing.isEarlyBirdActive &&
                  !isRefreshingPricing &&
                  cutoffDayMonth &&
                  resolvedPricing.regularFeePoisha > resolvedPricing.effectiveTotalFeePoisha && (
                    <p className={styles.regularNotice}>
                      Regular fee from <span className={styles.numerals}>{cutoffDayMonth}:</span>{" "}
                      <strong className={styles.numerals}>
                        {formatBdtLabel(resolvedPricing.regularFeePoisha)}.
                      </strong>
                    </p>
                  )}
              </div>

              {/* Supporting Column (~39%): The Program + Fanned Mentor Slideshow (equal card width) */}
              <div className={styles.supportColumn}>
                <aside aria-label="Program overview" className={styles.programCard}>
                  <div className={styles.programCardHeader}>
                    <h2 className={styles.supportHeading}>The program</h2>
                    <span className={styles.cohortPill}>
                      {selectedCourse.deliveryMode === "offline" ? "Offline cohort" : "Cohort"}
                    </span>
                  </div>
                  <p className={styles.programSummary}>{selectedCourse.summary}</p>

                  {programStats.length > 0 && (
                    <div className={styles.statGrid}>
                      {programStats.map((stat, idx) => {
                        const tone = (["01", "02", "03"] as const)[idx % 3];
                        return (
                          <div key={stat.label} className={styles.statItem} data-stat-tone={tone}>
                            <span className={`${styles.statValue} ${styles.numerals}`}>
                              {stat.value}
                            </span>
                            <span className={styles.statLabel}>{stat.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className={styles.cohortFactsPanel}>
                    <h3 className={styles.cohortFactsHeading}>Cohort overview</h3>
                    <ul className={styles.cohortFactsList}>
                      {selectedBatch.scheduleDescription && (
                        <li>
                          <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                          <span>{selectedBatch.scheduleDescription}</span>
                        </li>
                      )}
                      {(() => {
                        const batchVenue = selectedBatch.venue?.trim();
                        const courseVenue = selectedCourse.venue?.trim();
                        const isOfflineCourse = selectedCourse.deliveryMode === "offline";
                        const resolvedVenue =
                          batchVenue && !(isOfflineCourse && /^online$/i.test(batchVenue))
                            ? batchVenue
                            : courseVenue && !(isOfflineCourse && /^online$/i.test(courseVenue))
                              ? courseVenue
                              : isOfflineCourse
                                ? "In-person campus session (Dhaka)"
                                : null;
                        return resolvedVenue ? (
                          <li>
                            <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                            <span>{resolvedVenue}</span>
                          </li>
                        ) : null;
                      })()}
                      <li>
                        <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                        <span>
                          {resolvedPricing.effectiveTotalFeePoisha === 0n
                            ? "Direct online seat confirmation"
                            : "Verified payment via bKash gateway"}
                        </span>
                      </li>
                    </ul>
                  </div>
                </aside>

                {mentorCount > 0 && (
                  <section
                    ref={mentorSectionRef}
                    aria-labelledby="enroll-mentors-heading"
                    className={styles.mentorCarouselCard}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse") setMentorHovered(true);
                    }}
                    onPointerLeave={() => setMentorHovered(false)}
                    onFocusCapture={() => setMentorFocusWithin(true)}
                    onBlurCapture={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget)) setMentorFocusWithin(false);
                    }}
                  >
                    <div className={styles.mentorCarouselHeader}>
                      <div>
                        <p className={styles.mentorSectionEyebrow}>Our mentors</p>
                        <h2 id="enroll-mentors-heading" className={styles.mentorCarouselTitle}>
                          Meet the <em className={styles.serifAccent}>mentors</em>
                        </h2>
                      </div>
                      <span className={`${styles.mentorsCountBadge} ${styles.numerals}`}>
                        {mentorCount} {mentorCount === 1 ? "Mentor" : "Mentors"}
                      </span>
                    </div>

                    <div
                      className={styles.mentorStage}
                      role="group"
                      aria-roledescription="carousel"
                      aria-label="Course mentor slideshow"
                    >
                      <div className={styles.mentorCardTrack} aria-live="off">
                        {mentors.map((mentor, idx) => {
                          const prevIdx = (currentMentorIndex - 1 + mentorCount) % mentorCount;
                          const nextIdx = (currentMentorIndex + 1) % mentorCount;
                          const slot =
                            idx === currentMentorIndex
                              ? "current"
                              : mentorCount > 1 && idx === prevIdx
                                ? "prev"
                                : mentorCount > 2 && idx === nextIdx
                                  ? "next"
                                  : "hidden";
                          return (
                            <div
                              key={mentor.id}
                              data-slot={slot}
                              aria-hidden={slot !== "current" ? true : undefined}
                              className={styles.mentorDeckSlot}
                            >
                              <CompactMentorSlide mentor={mentor} />
                            </div>
                          );
                        })}
                      </div>

                      {canRotateMentors && (
                        <div className={styles.mentorStageControls}>
                          <button
                            type="button"
                            aria-label="Previous mentor"
                            className={styles.mentorStageArrow}
                            onClick={() => stepMentor(-1)}
                          >
                            <ArrowLeft size={15} aria-hidden="true" />
                          </button>
                          <span
                            data-testid="mentor-slide-counter"
                            className={`${styles.mentorStageCounter} ${styles.numerals}`}
                            aria-hidden="true"
                          >
                            {String(currentMentorIndex + 1).padStart(2, "0")} /{" "}
                            {String(mentorCount).padStart(2, "0")}
                          </span>
                          <button
                            type="button"
                            aria-label="Next mentor"
                            className={styles.mentorStageArrow}
                            onClick={() => stepMentor(1)}
                          >
                            <ArrowRight size={15} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                    <span
                      className={styles.srOnly}
                      role="status"
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      {mentorAnnouncement}
                    </span>
                  </section>
                )}
              </div>
            </div>

            {/* Bottom Support Strip: Payment problem? Contact us + WhatsApp */}
            <div className={styles.paymentHelpRow}>
              <span className={styles.paymentHelpText}>
                <strong>Payment problem?</strong>{" "}
                <Link href="/#contact" className={styles.paymentHelpLink}>
                  Contact us
                </Link>
              </span>
              {supportWhatsappHref && (
                <a
                  href={supportWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.whatsappBtn}
                >
                  <WhatsAppIcon />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
