"use client";

import React from "react";
import Image from "next/image";
import { AlertCircle, ArrowRight, Check } from "lucide-react";
import type { Batch, Course } from "@/lib/content";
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

              {/* Supporting Column (~37%): Elevated Bento Program Card */}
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
            </div>

            {/* Full-Width Elevated Mentor Showcase Panel (3 + 2 desktop, 2-col mobile) */}
            {mentors.length > 0 && (
              <section aria-labelledby="enroll-mentors-heading" className={styles.mentorsShowcase}>
                <div className={styles.mentorsHeader}>
                  <h2 id="enroll-mentors-heading" className={styles.mentorsHeading}>
                    Your industry mentors.
                  </h2>
                  <span className={`${styles.mentorsCountBadge} ${styles.numerals}`}>
                    {mentors.length} {mentors.length === 1 ? "Mentor" : "Mentors"}
                  </span>
                </div>

                <div className={styles.mentorGrid}>
                  {mentors.map((mentor, index) => {
                    const accentTone = (["01", "02", "03", "04"] as const)[index % 4];
                    return (
                      <figure
                        key={mentor.id}
                        className={styles.mentorCard}
                        data-accent={accentTone}
                      >
                        <div className={styles.mentorPhotoWrap}>
                          <Image
                            src={mentor.portraitSrc}
                            alt={mentor.name}
                            fill
                            loading={index < 4 ? "eager" : undefined}
                            sizes="(max-width: 919px) 46vw, 340px"
                            className={styles.mentorPhoto}
                          />
                        </div>
                        <figcaption className={styles.mentorCaption}>
                          <span className={styles.mentorName}>{mentor.name}</span>
                          {(mentor.role || mentor.organization) && (
                            <span className={styles.mentorRole}>
                              {[mentor.role, mentor.organization].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </figcaption>
                      </figure>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
