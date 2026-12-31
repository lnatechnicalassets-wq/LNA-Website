"use client";

import React from "react";
import Image from "next/image";
import { AlertCircle, ArrowRight } from "lucide-react";
import type { Batch, Course } from "@/lib/content";
import {
  formatBdtLabel,
  formatDhakaDate,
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
  mentors: readonly AdmissionsMentorCard[];
  programStats: ReadonlyArray<{ value: string; label: string }>;
  unavailableMessage: string | null;
  submitError?: string | null;
  canSubmitOnline: boolean;
  submissionClosedMessage: string | null;
  onChooseOption: (option: PaymentOptionCode) => void;
}

function getNextDhakaDayAfter(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  // Add 2 hours past 23:59:59+06:00 to reach next calendar day in Asia/Dhaka cleanly
  return formatDhakaDate(new Date(ms + 2 * 60 * 60 * 1000).toISOString());
}

function formatOptionTitle(option: QuotedPaymentOption): string {
  switch (option.option) {
    case "booking":
      return option.pricingTier === "early_bird" ? "Early-bird booking" : "Booking deposit";
    case "full_payment":
      return "Full payment";
    case "installment":
      return "Installment plan";
    case "free":
      return "Free registration";
  }
}

function formatOptionAction(option: PaymentOptionCode): string {
  switch (option) {
    case "booking":
      return "Choose booking";
    case "full_payment":
      return "Choose full payment";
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
  const nextRegularDate = getNextDhakaDayAfter(resolvedPricing?.earlyBirdEndsAt);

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
            <h2 className="text-base font-bold text-[#102C3B]">Select program intake</h2>
            {eligibleIntakes.length === 0 ? (
              <p className="mt-2 text-sm text-[#3C5663]">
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
                      onClick={() => onSelectIntake(item.course.id, item.batch.id)}
                      className={`${styles.intakeCard} ${isSelected ? styles.intakeCardActive : ""}`}
                    >
                      <span className="text-sm font-bold text-[#102C3B]">
                        {item.shortCourseTitle} / {item.intakeLabel}
                      </span>
                      <span className="text-xs text-[#3C5663]">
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
          <div className={styles.screenOneGrid}>
            {/* Main Column (~65%): Payment Selection Cards */}
            <div className={styles.mainColumn}>
              <h1 className={styles.pageTitle}>
                Choose how you <em className={styles.serifAccent}>pay.</em>
              </h1>

              {resolvedPricing.isEarlyBirdActive && resolvedPricing.earlyBirdEndsAt ? (
                <p className={styles.deadlineLead}>
                  Early-bird offer ends{" "}
                  <strong className={styles.numerals}>
                    {formatDhakaDate(resolvedPricing.earlyBirdEndsAt)}.
                  </strong>
                </p>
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

                  return (
                    <article
                      key={opt.option}
                      className={styles.passCard}
                      data-unavailable={!canProceed ? "true" : undefined}
                    >
                      <div className={styles.passPricePanel} data-tone={tone}>
                        <p className={styles.passPayNow}>Pay now</p>
                        <p className={`${styles.passAmount} ${styles.numerals}`}>
                          {opt.payTodayPoisha === 0n ? "Free" : formatBdtLabel(opt.payTodayPoisha)}
                        </p>
                      </div>

                      <div className={styles.passInfoPanel}>
                        <h2 className={styles.passHeading}>{formatOptionTitle(opt)}</h2>

                        <dl className={styles.feeLedger}>
                          <div className={styles.feeLedgerRow}>
                            <dt>Total fee</dt>
                            <dd className={styles.numerals}>
                              {formatBdtLabel(opt.totalFeePoisha)}
                            </dd>
                          </div>
                          <div className={styles.feeLedgerRow}>
                            <dt>Balance due</dt>
                            <dd className={styles.numerals}>
                              {formatBdtLabel(opt.remainingBalancePoisha)}
                            </dd>
                          </div>
                        </dl>

                        <p className={styles.passNote}>
                          {opt.option === "booking"
                            ? !opt.liveCheckoutAllowed
                              ? "Counts toward your course fee."
                              : opt.balanceDueAt
                                ? `Counts toward your course fee. Balance due by ${formatDhakaDate(opt.balanceDueAt)}.`
                                : "Counts toward your course fee. Balance due date: to be confirmed."
                            : opt.option === "full_payment"
                              ? "No remaining tuition balance."
                              : opt.option === "installment"
                                ? opt.balanceDueAt
                                  ? `Counts toward your course fee. Remaining balance due by ${formatDhakaDate(opt.balanceDueAt)}.`
                                  : "Counts toward your course fee."
                                : "No tuition fee is required for this registration."}
                        </p>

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
                resolvedPricing.earlyBirdEndsAt &&
                resolvedPricing.regularFeePoisha > resolvedPricing.effectiveTotalFeePoisha && (
                  <p className={styles.regularNotice}>
                    Regular fee for new enrollments from{" "}
                    <span className={styles.numerals}>{nextRegularDate}:</span>{" "}
                    <strong className={styles.numerals}>
                      {formatBdtLabel(resolvedPricing.regularFeePoisha)}.
                    </strong>
                  </p>
                )}
            </div>

            {/* Supporting Column (~35%): Program Overview & 5 Real Mentors */}
            <aside aria-label="Program overview and mentors" className={styles.supportColumn}>
              <h2 className={styles.supportHeading}>The program</h2>
              <p className={styles.programSummary}>{selectedCourse.summary}</p>

              {programStats.length > 0 && (
                <div className={styles.statGrid}>
                  {programStats.map((stat) => (
                    <div key={stat.label} className={styles.statItem}>
                      <span className={`${styles.statValue} ${styles.numerals}`}>{stat.value}</span>
                      <span className={styles.statLabel}>{stat.label}</span>
                    </div>
                  ))}
                </div>
              )}

              {mentors.length > 0 && (
                <section aria-labelledby="enroll-mentors-heading">
                  <h2 id="enroll-mentors-heading" className={styles.mentorsHeading}>
                    Your industry mentors
                  </h2>
                  <div className={styles.mentorGrid}>
                    {mentors.map((mentor, index) => {
                      const isTrailingOdd =
                        mentors.length % 2 === 1 && index === mentors.length - 1;
                      return (
                        <figure
                          key={mentor.id}
                          className={`${styles.mentorCard} ${isTrailingOdd ? styles.mentorCardFeatured : ""}`}
                        >
                          <div className={styles.mentorPhotoWrap}>
                            <Image
                              src={mentor.portraitSrc}
                              alt={mentor.name}
                              fill
                              loading={index < 4 ? "eager" : undefined}
                              sizes="(max-width: 919px) 46vw, 180px"
                              className={styles.mentorPhoto}
                            />
                          </div>
                          {isTrailingOdd ? (
                            <figcaption className={styles.mentorFeaturedMeta}>
                              <span aria-hidden="true" className={styles.mentorFeaturedRule} />
                              <span className={styles.mentorName}>{mentor.name}</span>
                              {(mentor.role || mentor.organization) && (
                                <span className={styles.mentorRole}>
                                  {[mentor.role, mentor.organization].filter(Boolean).join(" · ")}
                                </span>
                              )}
                            </figcaption>
                          ) : (
                            <figcaption className={styles.mentorName}>{mentor.name}</figcaption>
                          )}
                        </figure>
                      );
                    })}
                  </div>
                </section>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
