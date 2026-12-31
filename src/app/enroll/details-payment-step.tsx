"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  computeDiscountSummary,
  formatBdtLabel,
  formatDhakaDate,
  formatDhakaDayMonthTime,
  type QuotedPaymentOption,
  type ResolvedBatchPricing,
} from "@/lib/enrollment/pricing";
import {
  bkashTransactionIdError,
  bkashTransactionIdPattern,
} from "@/lib/enrollment/manual-payment";
import type { EnrollmentConfig, EnrollmentState, ProgramQuestion } from "@/lib/enrollment/types";
import { PaymentHelpRow } from "./payment-help-row";
import styles from "./enrollment-view.module.css";

export interface DetailsPaymentStepProps {
  shortCourseTitle: string;
  intakeLabel: string;
  resolvedPricing: ResolvedBatchPricing;
  selectedOption: QuotedPaymentOption;
  questions: readonly ProgramQuestion[];
  state: EnrollmentState;
  manualPaymentEnabled: boolean;
  canSubmitOnline: boolean;
  config: EnrollmentConfig;
  supportWhatsappHref?: string | null;
  transactionId: string;
  policyAccepted: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  fieldErrors: Record<string, string>;
  onBackToOptions: () => void;
  onUpdateField: (field: "fullName" | "email" | "whatsapp", value: string) => void;
  onUpdateAnswer: (questionId: string, value: string) => void;
  onChangeTransactionId: (value: string) => void;
  onChangePolicyAccepted: (accepted: boolean) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

function formatSummaryOptionLabel(opt: QuotedPaymentOption): string {
  switch (opt.option) {
    case "booking":
      return opt.pricingTier === "early_bird" ? "Early-bird booking" : "Booking deposit";
    case "full_payment":
      return opt.pricingTier === "regular" ? "Regular full payment" : "Full payment";
    case "installment":
      return "Installment plan";
    case "free":
      return "Free registration";
  }
}

export function DetailsPaymentStep({
  shortCourseTitle,
  intakeLabel,
  resolvedPricing,
  selectedOption,
  questions,
  state,
  manualPaymentEnabled,
  canSubmitOnline,
  config,
  supportWhatsappHref = null,
  transactionId,
  policyAccepted,
  isSubmitting,
  submitError,
  fieldErrors,
  onBackToOptions,
  onUpdateField,
  onUpdateAnswer,
  onChangeTransactionId,
  onChangePolicyAccepted,
  onSubmit,
}: DetailsPaymentStepProps) {
  const isFree = selectedOption.payTodayPoisha === 0n;
  const summaryTone =
    selectedOption.option === "booking" || selectedOption.option === "free"
      ? "teal"
      : selectedOption.option === "full_payment"
        ? "ocean"
        : "orange";

  // Pair initial two short text questions cleanly on desktop when matching the University + Department row
  const firstQuestion = questions[0];
  const secondQuestion = questions[1];
  const pairFirstTwo = firstQuestion?.type === "text" && secondQuestion?.type === "text";
  const remainingQuestions = pairFirstTwo ? questions.slice(2) : questions;

  const nextRegularDate = resolvedPricing.earlyBirdEndsAt
    ? formatDhakaDate(
        new Date(Date.parse(resolvedPricing.earlyBirdEndsAt) + 2 * 60 * 60 * 1000).toISOString()
      )
    : "";

  const ctaLabel = isSubmitting
    ? isFree
      ? "Confirming registration…"
      : manualPaymentEnabled
        ? "Submitting application…"
        : "Preparing bKash checkout…"
    : isFree
      ? "Complete free registration"
      : manualPaymentEnabled
        ? "Submit application"
        : `Continue to bKash · ${formatBdtLabel(selectedOption.payTodayPoisha)}`;

  const renderQuestionField = (q: ProgramQuestion) => {
    const val = state.answers[q.id] ?? "";
    const err = fieldErrors[q.id];
    const inputId = `enroll-question-${q.id}`;
    const errId = `${inputId}-error`;
    const placeholder =
      q.placeholder ||
      (q.id === "university"
        ? "e.g. University of Dhaka"
        : q.id === "department"
          ? "e.g. Management"
          : q.type === "textarea"
            ? "e.g. Build leadership skills, gain practical tools, etc."
            : "Enter answer");

    return (
      <div key={q.id} className={styles.fieldBlock}>
        <label htmlFor={inputId} className={styles.fieldLabel}>
          {q.label}{" "}
          {!q.required && !/\(optional\)/i.test(q.label) && (
            <span className={styles.fieldOptional}>(optional)</span>
          )}
        </label>
        {q.type === "select" && q.options ? (
          <select
            id={inputId}
            value={val}
            required={q.required}
            aria-invalid={Boolean(err)}
            aria-describedby={err ? errId : undefined}
            onChange={(e) => onUpdateAnswer(q.id, e.target.value)}
            className={styles.select}
          >
            <option value="">{q.placeholder || "Select your current professional phase"}</option>
            {q.options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : q.type === "textarea" ? (
          <textarea
            id={inputId}
            value={val}
            required={q.required}
            aria-invalid={Boolean(err)}
            aria-describedby={err ? errId : undefined}
            placeholder={placeholder}
            onChange={(e) => onUpdateAnswer(q.id, e.target.value)}
            className={styles.textarea}
          />
        ) : (
          <input
            id={inputId}
            type="text"
            value={val}
            required={q.required}
            aria-invalid={Boolean(err)}
            aria-describedby={err ? errId : undefined}
            placeholder={placeholder}
            onChange={(e) => onUpdateAnswer(q.id, e.target.value)}
            className={styles.input}
          />
        )}
        {err && (
          <p id={errId} className={styles.fieldError}>
            {err}
          </p>
        )}
      </div>
    );
  };

  const summaryDiscount = resolvedPricing.isEarlyBirdActive
    ? computeDiscountSummary(resolvedPricing.regularFeePoisha, selectedOption.totalFeePoisha)
    : { hasDiscount: false, savingsPoisha: 0n, discountPercent: 0n };

  return (
    <div className={styles.container}>
      <div className={styles.pageBody}>
        <button type="button" onClick={onBackToOptions} className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to options</span>
        </button>

        <p className={styles.pageEyebrow}>Applicant Details &amp; Checkout</p>
        <h1 className={styles.pageTitle}>
          Complete your <em className={styles.serifAccent}>enrollment.</em>
        </h1>
        <p className={styles.pageLead}>
          {isFree
            ? "Enter your details to confirm your free seat."
            : manualPaymentEnabled
              ? "Enter your details and bKash Transaction ID below."
              : "Enter your details, then continue to bKash."}
        </p>

        {submitError && (
          <div role="alert" className={styles.alertBanner}>
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className={styles.screenTwoGrid}>
          {/* Form Column (~64% Desktop) */}
          <form onSubmit={onSubmit} noValidate className={styles.formColumn}>
            {/* Group 1: Your details */}
            <section
              aria-labelledby="group-your-details"
              className={styles.formGroup}
              data-tone="ocean"
            >
              <div className={styles.groupHeader} data-tone="ocean">
                <span className={styles.groupBadgeIcon} aria-hidden="true">
                  <UserCheck size={16} strokeWidth={2.2} />
                </span>
                <h2 id="group-your-details" className={styles.groupHeading}>
                  Your details
                </h2>
              </div>

              <div className={styles.fieldGrid}>
                <div className={styles.fieldBlock}>
                  <label htmlFor="enroll-full-name" className={styles.fieldLabel}>
                    Full name
                  </label>
                  <input
                    id="enroll-full-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    value={state.fullName}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? "enroll-full-name-error" : undefined}
                    placeholder="e.g. Your full name"
                    onChange={(e) => onUpdateField("fullName", e.target.value)}
                    className={styles.input}
                  />
                  {fieldErrors.fullName && (
                    <p id="enroll-full-name-error" className={styles.fieldError}>
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className={styles.twoColRow}>
                  <div className={styles.fieldBlock}>
                    <label htmlFor="enroll-email" className={styles.fieldLabel}>
                      Email address
                    </label>
                    <input
                      id="enroll-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      required
                      value={state.email}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? "enroll-email-error" : undefined}
                      placeholder="e.g. yourname@email.com"
                      onChange={(e) => onUpdateField("email", e.target.value)}
                      className={styles.input}
                    />
                    {fieldErrors.email && (
                      <p id="enroll-email-error" className={styles.fieldError}>
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div className={styles.fieldBlock}>
                    <label htmlFor="enroll-whatsapp" className={styles.fieldLabel}>
                      WhatsApp / Phone
                    </label>
                    <input
                      id="enroll-whatsapp"
                      name="whatsapp"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      required
                      value={state.whatsapp}
                      aria-invalid={Boolean(fieldErrors.whatsapp)}
                      aria-describedby={fieldErrors.whatsapp ? "enroll-whatsapp-error" : undefined}
                      placeholder="e.g. 01XXXXXXXXX"
                      onChange={(e) => onUpdateField("whatsapp", e.target.value)}
                      className={styles.input}
                    />
                    {fieldErrors.whatsapp && (
                      <p id="enroll-whatsapp-error" className={styles.fieldError}>
                        {fieldErrors.whatsapp}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Group 2: Program questions */}
            {questions.length > 0 && (
              <section
                aria-labelledby="group-program-questions"
                className={styles.formGroup}
                data-tone="orange"
              >
                <div className={styles.groupHeader} data-tone="orange">
                  <span className={styles.groupBadgeIcon} aria-hidden="true">
                    <ClipboardList size={16} strokeWidth={2.2} />
                  </span>
                  <h2 id="group-program-questions" className={styles.groupHeading}>
                    Program questions
                  </h2>
                </div>

                <div className={styles.fieldGrid}>
                  {pairFirstTwo && (
                    <div className={styles.twoColRow}>
                      {renderQuestionField(firstQuestion)}
                      {renderQuestionField(secondQuestion)}
                    </div>
                  )}
                  {remainingQuestions.map((q) => renderQuestionField(q))}
                </div>
              </section>
            )}

            {/* Optional Manual Merchant Payment Fallback (only when enabled by runtime env) */}
            {!isFree && manualPaymentEnabled && (
              <section
                aria-label="bKash manual transaction verification"
                className={styles.formGroup}
              >
                <div className="rounded-lg border border-[#CBD8DF] bg-[#F7FAFB] p-4 space-y-3">
                  <p className="text-sm font-semibold text-[#102C3B]">
                    {config.payment.bkash.instruction}
                  </p>
                  <p className="text-sm text-[#3C5663]">
                    Merchant number:{" "}
                    <strong className={`font-mono ${styles.numerals}`}>
                      {config.payment.bkash.merchantNumber}
                    </strong>
                  </p>
                  <div className={styles.fieldBlock}>
                    <label htmlFor="enroll-manual-trx" className={styles.fieldLabel}>
                      bKash Transaction ID
                    </label>
                    <input
                      id="enroll-manual-trx"
                      type="text"
                      required
                      pattern={bkashTransactionIdPattern.source}
                      value={transactionId}
                      aria-invalid={Boolean(fieldErrors.transactionId)}
                      onChange={(e) => onChangeTransactionId(e.target.value)}
                      placeholder="e.g. BK15A2H90X"
                      className={styles.input}
                    />
                    {fieldErrors.transactionId && (
                      <p className={styles.fieldError}>{fieldErrors.transactionId}</p>
                    )}
                    <p className="mt-1 text-xs text-[#3C5663]">{bkashTransactionIdError}</p>
                  </div>
                </div>
              </section>
            )}

            {/* Official bKash Strip & Policy Acceptance */}
            {!isFree && !manualPaymentEnabled && (
              <div className={styles.bkashStripCard}>
                <span className={styles.bkashMethodLabel}>
                  <ShieldCheck size={17} strokeWidth={2.2} aria-hidden="true" />
                  <span>Payment via bKash</span>
                </span>
                <span className={styles.bkashBrand}>
                  <Image src="/images/payments/bkash-bird.png" alt="bKash" width={24} height={24} />
                  <span>bKash Checkout</span>
                </span>
              </div>
            )}

            <label
              className={styles.consentLabel}
              data-checked={policyAccepted ? "true" : undefined}
            >
              <input
                id="enroll-policy-consent"
                type="checkbox"
                checked={policyAccepted}
                onChange={(e) => onChangePolicyAccepted(e.target.checked)}
              />
              <span>
                I accept the enrollment{" "}
                <Link href="/terms" target="_blank" rel="noopener noreferrer">
                  terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" target="_blank" rel="noopener noreferrer">
                  privacy policy
                </Link>
                .
              </span>
            </label>
            {fieldErrors.policyAccepted && (
              <p className={`${styles.fieldError} mb-3`}>{fieldErrors.policyAccepted}</p>
            )}

            <button
              type="submit"
              data-tone={summaryTone}
              disabled={!canSubmitOnline || !selectedOption.liveCheckoutAllowed || isSubmitting}
              className={`${styles.primaryBtn} ${styles.submitBtnFull}`}
            >
              <span className={styles.numerals}>{ctaLabel}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>

            {!isFree && !manualPaymentEnabled && (
              <p className={styles.handoverCaption}>You will complete payment on bKash.</p>
            )}
          </form>

          {/* Financial Summary Column (~36% Desktop, Top on Mobile) */}
          <aside aria-label="Selected payment summary" className={styles.summaryColumn}>
            <div
              className={`${styles.summaryPanel} ${styles.summarySticky}`}
              data-tone={summaryTone}
            >
              <div className={styles.summaryHeader}>
                <div className={styles.summaryTitleRow}>
                  <h2 className={styles.summaryTitle}>
                    {shortCourseTitle} · {intakeLabel}
                  </h2>
                  {summaryDiscount.hasDiscount && (
                    <span className={`${styles.savingsBadge} ${styles.numerals}`}>
                      Save {formatBdtLabel(summaryDiscount.savingsPoisha)}
                    </span>
                  )}
                </div>
                <div className={styles.summarySubRow}>
                  <span>{formatSummaryOptionLabel(selectedOption)}</span>
                  <button
                    type="button"
                    onClick={onBackToOptions}
                    className={styles.inlineActionLink}
                  >
                    Change option
                  </button>
                </div>
              </div>

              <div className={styles.summaryPayBox} data-tone={summaryTone}>
                <p className={styles.summaryPayLabel}>Pay now</p>
                {summaryDiscount.hasDiscount && selectedOption.option === "full_payment" && (
                  <p className={`${styles.passPanelStrike} ${styles.numerals}`}>
                    {formatBdtLabel(resolvedPricing.regularFeePoisha)}
                  </p>
                )}
                <p className={`${styles.summaryPayAmount} ${styles.numerals}`}>
                  {isFree ? "Free" : formatBdtLabel(selectedOption.payTodayPoisha)}
                </p>
              </div>

              <dl className={styles.feeLedger}>
                <div className={styles.feeLedgerRow}>
                  <dt>Total fee</dt>
                  <dd className={styles.numerals}>
                    {summaryDiscount.hasDiscount ? (
                      <span className={styles.discountedPricePair}>
                        <s className={styles.strikeFee}>
                          {formatBdtLabel(resolvedPricing.regularFeePoisha)}
                        </s>
                        <span>{formatBdtLabel(selectedOption.totalFeePoisha)}</span>
                      </span>
                    ) : (
                      formatBdtLabel(selectedOption.totalFeePoisha)
                    )}
                  </dd>
                </div>
                <div className={styles.feeLedgerRow}>
                  <dt>Balance due</dt>
                  <dd className={styles.numerals}>
                    {formatBdtLabel(selectedOption.remainingBalancePoisha)}
                  </dd>
                </div>
              </dl>

              {selectedOption.option === "booking" && (
                <p className={styles.summaryBookingNote}>
                  Your booking payment counts toward the course fee.
                </p>
              )}

              {(resolvedPricing.isEarlyBirdActive ||
                selectedOption.remainingBalancePoisha > 0n) && (
                <div className={styles.summaryMetaCard}>
                  {resolvedPricing.isEarlyBirdActive && resolvedPricing.earlyBirdEndsAt && (
                    <div className={styles.summaryMetaBanner}>
                      <CalendarClock size={16} strokeWidth={2.2} aria-hidden="true" />
                      <span className={styles.numerals}>
                        Early-bird offer ends {formatDhakaDate(resolvedPricing.earlyBirdEndsAt)}
                      </span>
                    </div>
                  )}

                  {(resolvedPricing.regularFeePoisha > selectedOption.totalFeePoisha ||
                    selectedOption.remainingBalancePoisha > 0n) && (
                    <div className={styles.summaryMetaBody}>
                      {resolvedPricing.isEarlyBirdActive &&
                        resolvedPricing.regularFeePoisha > selectedOption.totalFeePoisha && (
                          <p className={styles.summaryRegularNote}>
                            Regular fee from{" "}
                            <span className={styles.numerals}>{nextRegularDate}:</span>{" "}
                            <strong className={styles.numerals}>
                              {formatBdtLabel(resolvedPricing.regularFeePoisha)}.
                            </strong>
                          </p>
                        )}

                      {selectedOption.remainingBalancePoisha > 0n && (
                        <p className={styles.summaryBalanceNote}>
                          {selectedOption.balanceDueAt
                            ? `Balance due before ${formatDhakaDayMonthTime(selectedOption.balanceDueAt)}`
                            : "Balance due date: to be confirmed"}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* Bottom Support Strip: Payment problem? Contact us + WhatsApp */}
        <PaymentHelpRow supportWhatsappHref={supportWhatsappHref} />
      </div>
    </div>
  );
}
