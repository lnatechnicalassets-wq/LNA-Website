"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock, RefreshCw, ShieldCheck } from "lucide-react";
import { formatBdtLabel, formatDhakaDate } from "@/lib/enrollment/pricing";
import type { EnrollmentOutcomeSummary } from "@/lib/enrollment/types";
import { CheckoutReceiptDownload } from "./checkout-receipt-download";
import styles from "./enrollment-view.module.css";

export interface PaymentOutcomeStepProps {
  outcome: EnrollmentOutcomeSummary;
  checkoutReceiptAvailable: boolean;
  retrying: boolean;
  retryError: string | null;
  reQuoteRegularPoisha: number | null;
  onRetryPayment: (acceptRegularPoisha?: number) => void;
  onResetToStart: () => void;
}

export function PaymentOutcomeStep({
  outcome,
  checkoutReceiptAvailable,
  retrying,
  retryError,
  reQuoteRegularPoisha,
  onRetryPayment,
  onResetToStart,
}: PaymentOutcomeStepProps) {
  const isFree = outcome.paymentMethod === "free" || outcome.payablePoisha === 0;
  const isBookingConfirmed =
    outcome.outcome === "confirmed" &&
    (outcome.financialStatus === "booking_confirmed" ||
      (outcome.outstandingPoisha !== undefined && outcome.outstandingPoisha > 0));
  const isBalanceSettlement = outcome.latestCollectionKind === "balance_settlement";

  const heading =
    outcome.outcome === "confirmed"
      ? isFree
        ? "Registration confirmed."
        : isBookingConfirmed
          ? "Booking confirmed."
          : isBalanceSettlement
            ? "Tuition balance settled."
            : "Enrollment confirmed."
      : outcome.outcome === "review_hold"
        ? "Payment under review."
        : outcome.outcome === "cancelled"
          ? "Payment cancelled."
          : outcome.outcome === "failed"
            ? "Payment not completed."
            : outcome.outcome === "moved"
              ? "Application moved."
              : "Awaiting verification.";

  return (
    <div className={styles.container}>
      <div className={styles.pageBody}>
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#E2E2E8] bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-3">
            {outcome.outcome === "confirmed" ? (
              <CheckCircle2 size={28} className="mt-1 shrink-0 text-[#111216]" aria-hidden="true" />
            ) : outcome.outcome === "review_hold" || outcome.outcome === "pending" ? (
              <Clock size={28} className="mt-1 shrink-0 text-[#8F6B32]" aria-hidden="true" />
            ) : (
              <AlertCircle size={28} className="mt-1 shrink-0 text-[#A82A4B]" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-normal tracking-tight text-[#111216]">
                {heading}
              </h1>
              <p className="text-sm text-[#666A73]">
                {outcome.courseTitle} · {outcome.batchName}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF8F4] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#111216]">LNA Application ID</span>
            <span
              data-testid="application-id-value"
              className={`font-mono text-base font-semibold text-[#8F6B32] ${styles.numerals}`}
            >
              {outcome.applicationReference}
            </span>
          </div>

          {outcome.outcome === "confirmed" && (
            <div className="space-y-3 text-sm text-[#3C5663]">
              <dl className={styles.feeLedger}>
                {outcome.latestCollectionPoisha !== undefined && (
                  <div className={styles.feeLedgerRow}>
                    <dt>Verified payment received</dt>
                    <dd className={styles.numerals}>
                      {formatBdtLabel(outcome.latestCollectionPoisha)}
                    </dd>
                  </div>
                )}
                {outcome.agreedTotalFeePoisha !== undefined && (
                  <div className={styles.feeLedgerRow}>
                    <dt>Agreed total course fee</dt>
                    <dd className={styles.numerals}>
                      {formatBdtLabel(outcome.agreedTotalFeePoisha)}
                    </dd>
                  </div>
                )}
                {outcome.outstandingPoisha !== undefined && (
                  <div className={styles.feeLedgerRow}>
                    <dt>Remaining balance due</dt>
                    <dd className={styles.numerals}>{formatBdtLabel(outcome.outstandingPoisha)}</dd>
                  </div>
                )}
              </dl>

              {isBookingConfirmed && outcome.outstandingPoisha !== undefined && (
                <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF8F4] p-4 space-y-2 text-[#111216]">
                  <p className="font-semibold">
                    Your seat is confirmed with a remaining balance of{" "}
                    <span className={styles.numerals}>
                      {formatBdtLabel(outcome.outstandingPoisha)}
                    </span>
                    .
                  </p>
                  <p className="text-xs sm:text-sm text-[#666A73]">
                    {outcome.agreedBalanceDueAt
                      ? `Balance due by ${formatDhakaDate(outcome.agreedBalanceDueAt)}.`
                      : "Balance due date: to be confirmed."}{" "}
                    You can return to Application Status anytime using your registered email to
                    settle this remaining balance without submitting another application.
                  </p>
                  <Link href="/status" className={styles.inlineActionLink}>
                    Open Application Status
                  </Link>
                </div>
              )}

              {checkoutReceiptAvailable && (
                <CheckoutReceiptDownload reference={outcome.applicationReference} />
              )}
            </div>
          )}

          {(outcome.outcome === "pending" || outcome.outcome === "review_hold") && (
            <div className="space-y-3 text-sm text-[#3C5663]">
              <p>
                {outcome.outcome === "review_hold"
                  ? "This transaction has been flagged for verification by Admissions. Your application is saved—do not submit a second payment."
                  : "We are awaiting server-to-server confirmation from bKash. Do not pay again; check Application Status in a few moments using your email address."}
              </p>
              <Link href="/status" className={styles.primaryBtn}>
                <ShieldCheck size={17} aria-hidden="true" />
                <span>Check Application Status</span>
              </Link>
            </div>
          )}

          {(outcome.outcome === "failed" || outcome.outcome === "cancelled") && (
            <div className="space-y-4 text-sm text-[#3C5663]">
              {outcome.paymentErrorMessage && (
                <p className="font-medium text-[#A82A4B]">{outcome.paymentErrorMessage}</p>
              )}
              <p>
                Your seat hold remains reserved while unexpired so you can retry payment without
                re-entering your application.
              </p>

              {reQuoteRegularPoisha !== null && (
                <div className="rounded-lg border border-[#F5D0A9] bg-[#FFF8F1] p-4 space-y-3 text-[#102C3B]">
                  <p className="font-bold">Early-bird offer has ended</p>
                  <p className="text-sm">
                    The regular course fee is now{" "}
                    <strong className={styles.numerals}>
                      {formatBdtLabel(reQuoteRegularPoisha)}
                    </strong>
                    . Confirm to continue to bKash at the updated regular price.
                  </p>
                  <button
                    type="button"
                    disabled={retrying}
                    onClick={() => onRetryPayment(reQuoteRegularPoisha)}
                    className={styles.primaryBtn}
                  >
                    <RefreshCw size={16} aria-hidden="true" />
                    <span className={styles.numerals}>
                      Accept {formatBdtLabel(reQuoteRegularPoisha)} and pay via bKash
                    </span>
                  </button>
                </div>
              )}

              {retryError && !reQuoteRegularPoisha && (
                <p role="alert" className="text-sm font-semibold text-[#A82A4B]">
                  {retryError}
                </p>
              )}

              {outcome.canRetry && reQuoteRegularPoisha === null && (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={retrying}
                    onClick={() => onRetryPayment()}
                    className={styles.primaryBtn}
                  >
                    <RefreshCw size={16} aria-hidden="true" />
                    <span>{retrying ? "Starting bKash checkout…" : "Retry bKash payment"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetToStart}
                    className={styles.inlineActionLink}
                  >
                    Start over
                  </button>
                </div>
              )}
            </div>
          )}

          {outcome.outcome === "moved" && (
            <div className="space-y-3 text-sm text-[#3C5663]">
              <p>
                This application was transferred to an updated batch. Use Application Status to view
                your current active enrollment and receipt.
              </p>
              <Link href="/status" className={styles.primaryBtn}>
                Open Application Status
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
