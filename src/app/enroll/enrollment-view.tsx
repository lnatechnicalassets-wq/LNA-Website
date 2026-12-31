"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { usePublicLoading } from "@/components/public/public-loading-controller";
import type { Course } from "@/lib/content";
import {
  canBatchAcceptApplications,
  getBatchPayablePoisha,
  type Batch,
} from "@/lib/content/batches";
import {
  deriveFallbackBatchPricingConfig,
  isEarlyBirdWindowActive,
  resolveBatchPricing,
  selectQuotedOption,
  type BatchPricingConfig,
  type PaymentOptionCode,
} from "@/lib/enrollment/pricing";
import {
  bkashTransactionIdPattern,
  normalizeBkashTransactionId,
} from "@/lib/enrollment/manual-payment";
import { isValidBdPhone } from "@/lib/enrollment/status";
import type {
  EnrollmentConfig,
  EnrollmentOutcomeSummary,
  EnrollmentState,
} from "@/lib/enrollment/types";
import type { SerializedBatchPricingConfig } from "@/server/admin/batch-pricing";
import { AdmissionsStepper, type AdmissionsStepId } from "./admissions-stepper";
import { DetailsPaymentStep } from "./details-payment-step";
import styles from "./enrollment-view.module.css";
import {
  PaymentOptionStep,
  type AdmissionsMentorCard,
  type EligibleIntakeItem,
} from "./payment-option-step";
import { PaymentOutcomeStep } from "./payment-outcome-step";

export interface EnrollmentSubmissionPayload {
  courseId: string;
  batchId: string;
  fullName: string;
  email: string;
  whatsapp: string;
  answers: Record<string, string>;
  transactionId?: string;
  questionVersion?: number;
  expectedPayablePoisha: number;
  expectedTotalFeePoisha?: number;
  paymentOption?: PaymentOptionCode;
  policyAccepted: boolean;
}

export interface EnrollmentCheckoutResponse {
  isFree: boolean;
  applicationReference: string;
  status: "confirmed" | "pending";
  checkoutUrl?: string;
  holdExpiresAt?: string | null;
  outcomeToken?: string;
  paymentOption?: PaymentOptionCode;
  agreedTotalFeePoisha?: number;
  payableTodayPoisha?: number;
  outstandingPoisha?: number;
}

export interface RetryCheckoutResponse {
  applicationReference: string;
  checkoutUrl: string;
  holdExpiresAt?: string | null;
  outcomeToken?: string;
}

export interface EnrollmentViewProps {
  courses: Course[];
  batches: Batch[];
  config: EnrollmentConfig;
  batchPricingMap?: Record<string, SerializedBatchPricingConfig>;
  courseMentorsMap?: Record<string, AdmissionsMentorCard[]>;
  supportWhatsappHref?: string | null;
  checkoutMode?: "closed" | "mock" | "live";
  sandboxPaymentEnabled?: boolean;
  manualPaymentEnabled?: boolean;
  freeRegistrationEnabled?: boolean;
  initialOutcome?: EnrollmentOutcomeSummary | null;
  checkoutReceiptAvailable?: boolean;
  invalidOutcomeNotice?: boolean;
  initialNowMs?: number;
  onRefreshPricing?: () => void | Promise<void>;
  onStartCheckout?: (
    payload: EnrollmentSubmissionPayload
  ) => EnrollmentCheckoutResponse | Promise<EnrollmentCheckoutResponse>;
  onRetryCheckout?: (payload: {
    applicationReference: string;
    outcomeToken: string;
    acceptRegularFeePoisha?: number;
  }) => RetryCheckoutResponse | Promise<RetryCheckoutResponse>;
  onRedirectToCheckout?: (url: string) => void;
}

async function defaultStartCheckout(
  payload: EnrollmentSubmissionPayload
): Promise<EnrollmentCheckoutResponse> {
  const res = await fetch("/api/enrollments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | (EnrollmentCheckoutResponse & { ok?: boolean; message?: string; code?: string })
    | null;
  if (!res.ok || !data || data.ok === false) {
    const error = new Error(
      data?.message || "Unable to submit your application right now. Please try again."
    );
    error.name = data?.code || "Error";
    throw error;
  }
  return data;
}

async function defaultRetryCheckout(payload: {
  applicationReference: string;
  outcomeToken: string;
  acceptRegularFeePoisha?: number;
}): Promise<RetryCheckoutResponse> {
  const res = await fetch("/api/enrollments/retry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | (RetryCheckoutResponse & {
        ok?: boolean;
        message?: string;
        code?: string;
        regularFeePoisha?: number;
      })
    | null;
  if (!res.ok || !data || data.ok === false) {
    const err = new Error(
      data?.message || "Unable to restart bKash checkout right now. Please try again."
    ) as Error & { regularFeePoisha?: number };
    err.name = data?.code || "Error";
    if (typeof data?.regularFeePoisha === "number") {
      err.regularFeePoisha = data.regularFeePoisha;
    }
    throw err;
  }
  return data;
}

function hydratePricingConfig(
  batch: Batch,
  serialized?: SerializedBatchPricingConfig
): BatchPricingConfig {
  if (!serialized) {
    return deriveFallbackBatchPricingConfig(batch);
  }
  return {
    id: serialized.id,
    batchId: serialized.batchId,
    versionNumber: serialized.versionNumber,
    regularFeePoisha: BigInt(serialized.regularFeePoisha),
    earlyBirdFeePoisha:
      serialized.earlyBirdFeePoisha !== null ? BigInt(serialized.earlyBirdFeePoisha) : null,
    earlyBirdStartsAt: serialized.earlyBirdStartsAt,
    earlyBirdEndsAt: serialized.earlyBirdEndsAt,
    bookingEnabled: serialized.bookingEnabled,
    bookingAmountPoisha:
      serialized.bookingAmountPoisha !== null ? BigInt(serialized.bookingAmountPoisha) : null,
    balanceDueAt: serialized.balanceDueAt,
    fullPaymentEnabled: serialized.fullPaymentEnabled,
    installmentsEnabled: serialized.installmentsEnabled,
    earlyBirdInstallmentAmountPoisha:
      serialized.earlyBirdInstallmentAmountPoisha !== null
        ? BigInt(serialized.earlyBirdInstallmentAmountPoisha)
        : null,
    regularInstallmentAmountPoisha:
      serialized.regularInstallmentAmountPoisha !== null
        ? BigInt(serialized.regularInstallmentAmountPoisha)
        : null,
    installmentDueAt: serialized.installmentDueAt,
  };
}

function shortCourseLabel(course: Course): string {
  if (course.id === "mto-readiness" || course.id === "mto") return "MTO Readiness";
  return course.title;
}

function shortIntakeLabel(batch: Batch): string {
  return `Batch ${batch.batchNumber}`;
}

function deriveProgramStats(
  course: Course,
  batch: Batch,
  mentorCount: number
): Array<{ value: string; label: string }> {
  if (course.id === "mto-readiness" || course.id === "mto") {
    return [
      { value: "16", label: "sessions" },
      { value: "2", label: "industry visits" },
      { value: String(mentorCount || 5), label: "mentors" },
    ];
  }
  const stats: Array<{ value: string; label: string }> = [];
  if (course.modules.length > 0) {
    stats.push({ value: String(course.modules.length), label: "modules" });
  }
  if (batch.scheduleDescription) {
    const match = batch.scheduleDescription.match(/\d+/);
    if (match) {
      stats.push({ value: match[0], label: "sessions" });
    }
  }
  if (mentorCount > 0) {
    stats.push({ value: String(mentorCount), label: mentorCount === 1 ? "mentor" : "mentors" });
  }
  return stats;
}

export function EnrollmentView({
  courses,
  batches,
  config,
  batchPricingMap,
  courseMentorsMap,
  supportWhatsappHref = null,
  checkoutMode = "closed",
  manualPaymentEnabled = false,
  freeRegistrationEnabled = false,
  initialOutcome = null,
  checkoutReceiptAvailable = false,
  invalidOutcomeNotice = false,
  initialNowMs,
  onRefreshPricing,
  onStartCheckout,
  onRetryCheckout,
  onRedirectToCheckout,
}: EnrollmentViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { start: startLoading } = usePublicLoading();
  const submissionLock = useRef(false);
  const [nowMs, setNowMs] = useState<number>(() => initialNowMs ?? Date.now());
  const clockOffsetRef = useRef<number>(0);
  const sawActiveEarlyBirdRef = useRef<boolean>(false);
  const lastPricingEpochRef = useRef<string>("");
  const refreshedExpiryKeyRef = useRef<string>("");
  const [refreshCallbackPending, setRefreshCallbackPending] = useState(false);
  const [isRefreshPending, startRefreshTransition] = useTransition();

  const urlCourseId = searchParams.get("course") || searchParams.get("program") || "";
  const urlBatchId = searchParams.get("batch") || "";

  const canSubmitPaid = Boolean(
    config.payment.submissionEnabled && (checkoutMode !== "closed" || manualPaymentEnabled)
  );
  const canSubmitFree = freeRegistrationEnabled || canSubmitPaid;

  const publishedCourses = useMemo(
    () => courses.filter((c) => c.status === "published"),
    [courses]
  );

  const eligibleIntakes = useMemo<EligibleIntakeItem[]>(() => {
    const list: EligibleIntakeItem[] = [];
    for (const course of publishedCourses) {
      const courseBatches = batches.filter(
        (b) => b.courseId === course.id && canBatchAcceptApplications(b)
      );
      for (const batch of courseBatches) {
        list.push({
          course,
          batch,
          shortCourseTitle: shortCourseLabel(course),
          intakeLabel: shortIntakeLabel(batch),
        });
      }
    }
    return list;
  }, [publishedCourses, batches]);

  // Preselect intake strictly following Section 4 rules
  const initialSelection = useMemo<{
    courseId: string;
    batchId: string;
    unavailableMessage: string | null;
  }>(() => {
    if (urlCourseId) {
      const matchedCourse = publishedCourses.find((c) => c.id === urlCourseId);
      if (!matchedCourse) {
        return {
          courseId: "",
          batchId: "",
          unavailableMessage:
            "The requested program is not currently accepting online enrollments. Select an available intake below.",
        };
      }
      if (urlBatchId) {
        const matchedBatch = batches.find(
          (b) => b.id === urlBatchId && b.courseId === matchedCourse.id
        );
        if (matchedBatch && canBatchAcceptApplications(matchedBatch)) {
          return { courseId: matchedCourse.id, batchId: matchedBatch.id, unavailableMessage: null };
        }
        return {
          courseId: "",
          batchId: "",
          unavailableMessage:
            "The requested batch is not open for enrollment. Choose an available intake below.",
        };
      }
      const courseIntakes = eligibleIntakes.filter((i) => i.course.id === matchedCourse.id);
      if (courseIntakes.length >= 1) {
        return {
          courseId: matchedCourse.id,
          batchId: courseIntakes[0].batch.id,
          unavailableMessage: null,
        };
      }
      return {
        courseId: "",
        batchId: "",
        unavailableMessage:
          "This course currently has no open intake for online enrollment. Choose another available intake below.",
      };
    }

    if (eligibleIntakes.length === 1) {
      return {
        courseId: eligibleIntakes[0].course.id,
        batchId: eligibleIntakes[0].batch.id,
        unavailableMessage: null,
      };
    }

    // Also preselect if only MTO Readiness Batch 1 or a primary open intake is configured unambiguously?
    // When multiple intakes exist and no URL selection was given, show combined picker clearly.
    return {
      courseId: eligibleIntakes.length > 0 ? eligibleIntakes[0].course.id : "",
      batchId: eligibleIntakes.length === 1 ? eligibleIntakes[0].batch.id : "",
      unavailableMessage: null,
    };
  }, [urlCourseId, urlBatchId, publishedCourses, batches, eligibleIntakes]);

  const [state, setState] = useState<EnrollmentState>(() => ({
    courseId: initialSelection.courseId,
    batchId: initialSelection.batchId,
    fullName: "",
    email: "",
    whatsapp: "",
    answers: {},
    paymentMethod: "bkash",
    applicationReference: initialOutcome?.applicationReference ?? "",
    isFree: initialOutcome?.paymentMethod === "free",
  }));

  const [activeStep, setActiveStep] = useState<AdmissionsStepId>(() =>
    initialOutcome ? "payment" : "choose"
  );
  const [selectedOptionCode, setSelectedOptionCode] = useState<PaymentOptionCode | null>(null);
  const [showIntakePicker, setShowIntakePicker] = useState(false);
  const [unavailableMessage, setUnavailableMessage] = useState<string | null>(
    initialSelection.unavailableMessage
  );
  const [transactionId, setTransactionId] = useState("");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<EnrollmentOutcomeSummary | null>(initialOutcome);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [reQuoteRegularPoisha, setReQuoteRegularPoisha] = useState<number | null>(null);

  const selectedCourse = useMemo(
    () => publishedCourses.find((c) => c.id === state.courseId) ?? null,
    [publishedCourses, state.courseId]
  );

  const selectedBatch = useMemo(
    () => batches.find((b) => b.id === state.batchId && b.courseId === state.courseId) ?? null,
    [batches, state.batchId, state.courseId]
  );

  const rawPricingConfig = useMemo(() => {
    if (!selectedBatch) return null;
    return hydratePricingConfig(selectedBatch, batchPricingMap?.[selectedBatch.id]);
  }, [selectedBatch, batchPricingMap]);

  const rawEndsAtMs = useMemo(() => {
    if (!rawPricingConfig?.earlyBirdEndsAt) return null;
    const ms = Date.parse(rawPricingConfig.earlyBirdEndsAt);
    return Number.isFinite(ms) ? ms : null;
  }, [rawPricingConfig]);

  const pricingEpochKey = useMemo(() => {
    if (!selectedBatch || !rawPricingConfig) return "";
    return `${selectedBatch.id}:${rawPricingConfig.versionNumber}:${rawPricingConfig.earlyBirdEndsAt ?? ""}`;
  }, [selectedBatch, rawPricingConfig]);

  useEffect(() => {
    if (initialNowMs !== undefined) {
      clockOffsetRef.current = initialNowMs - Date.now();
      setNowMs(initialNowMs);
    } else {
      clockOffsetRef.current = 0;
    }
  }, [initialNowMs]);

  useEffect(() => {
    if (rawEndsAtMs === null) return;
    const syncClock = () => {
      setNowMs(Date.now() + clockOffsetRef.current);
    };
    syncClock();
    if (Date.now() + clockOffsetRef.current >= rawEndsAtMs) return;

    const timer = window.setInterval(syncClock, 1000);
    document.addEventListener("visibilitychange", syncClock);
    window.addEventListener("focus", syncClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", syncClock);
      window.removeEventListener("focus", syncClock);
    };
  }, [rawEndsAtMs]);

  useEffect(() => {
    if (!pricingEpochKey || !rawPricingConfig) return;
    if (lastPricingEpochRef.current !== pricingEpochKey) {
      lastPricingEpochRef.current = pricingEpochKey;
      sawActiveEarlyBirdRef.current = isEarlyBirdWindowActive(rawPricingConfig, nowMs);
    } else if (isEarlyBirdWindowActive(rawPricingConfig, nowMs)) {
      sawActiveEarlyBirdRef.current = true;
    }

    if (
      sawActiveEarlyBirdRef.current &&
      rawEndsAtMs !== null &&
      nowMs >= rawEndsAtMs &&
      refreshedExpiryKeyRef.current !== pricingEpochKey
    ) {
      refreshedExpiryKeyRef.current = pricingEpochKey;
      if (onRefreshPricing) {
        setRefreshCallbackPending(true);
        void Promise.resolve(onRefreshPricing()).finally(() => setRefreshCallbackPending(false));
      } else {
        startRefreshTransition(() => {
          router.refresh();
        });
      }
    }
  }, [pricingEpochKey, rawPricingConfig, rawEndsAtMs, nowMs, onRefreshPricing, router]);

  const isRefreshingPricing = refreshCallbackPending || isRefreshPending;

  const resolvedPricing = useMemo(() => {
    if (!rawPricingConfig) return null;
    const evaluationNowMs =
      rawEndsAtMs !== null && nowMs >= rawEndsAtMs ? Math.max(nowMs, rawEndsAtMs + 1) : nowMs;
    return resolveBatchPricing(rawPricingConfig, evaluationNowMs, { checkoutMode });
  }, [rawPricingConfig, rawEndsAtMs, nowMs, checkoutMode]);

  const selectedOption = useMemo(() => {
    if (!resolvedPricing || !selectedOptionCode) return null;
    return selectQuotedOption(resolvedPricing, selectedOptionCode);
  }, [resolvedPricing, selectedOptionCode]);

  const questions = useMemo(
    () => (state.courseId ? (config.programQuestions[state.courseId] ?? []) : []),
    [config.programQuestions, state.courseId]
  );

  const currentMentors = useMemo(
    () => (selectedCourse ? (courseMentorsMap?.[selectedCourse.id] ?? []) : []),
    [selectedCourse, courseMentorsMap]
  );

  const programStats = useMemo(() => {
    if (!selectedCourse || !selectedBatch) return [];
    return deriveProgramStats(selectedCourse, selectedBatch, currentMentors.length);
  }, [selectedCourse, selectedBatch, currentMentors.length]);

  const batchPayablePoisha = selectedBatch ? getBatchPayablePoisha(selectedBatch) : 0;
  const canSubmitOnline =
    selectedOption !== null
      ? selectedOption.payTodayPoisha === 0n
        ? canSubmitFree
        : canSubmitPaid
      : batchPayablePoisha === 0
        ? canSubmitFree
        : canSubmitPaid;

  const submissionClosedMessage =
    selectedBatch && !canSubmitOnline
      ? "Online applications for paid enrollment are currently closed."
      : null;

  const completedSteps = useMemo(() => {
    const done = new Set<AdmissionsStepId>();
    if (activeStep === "details") {
      done.add("choose");
    } else if (activeStep === "payment") {
      done.add("choose");
      done.add("details");
      if (outcome?.outcome === "confirmed") {
        done.add("payment");
      }
    }
    return done;
  }, [activeStep, outcome]);

  const handleSelectIntake = (courseId: string, batchId: string) => {
    const changingCourse = courseId !== state.courseId;
    setState((prev) => ({
      ...prev,
      courseId,
      batchId,
      // Keep compatible answers when switching batch in same course; reset course-specific answers when course changes
      answers: changingCourse ? {} : prev.answers,
    }));
    setSelectedOptionCode(null);
    setShowIntakePicker(false);
    setUnavailableMessage(null);
    setFieldErrors({});
    setSubmitError(null);
  };

  const handleChooseOption = (opt: PaymentOptionCode) => {
    if (isRefreshingPricing) return;
    setSelectedOptionCode(opt);
    setSubmitError(null);
    setFieldErrors({});
    setActiveStep("details");
    if (typeof window !== "undefined") {
      try {
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo?.({ top: 0, behavior: reduced ? "auto" : "smooth" });
      } catch {
        // jsdom does not implement scrollTo
      }
    }
  };

  const handleBackToOptions = () => {
    setSubmitError(null);
    setActiveStep("choose");
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (state.fullName.trim().length < 2) {
      errors.fullName = "Enter your full name.";
    }
    const emailTrimmed = state.email.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      errors.email = "Enter a valid email address.";
    }
    if (!isValidBdPhone(state.whatsapp)) {
      errors.whatsapp = "Enter a valid Bangladesh phone number (e.g. 017XXXXXXXX).";
    }

    for (const q of questions) {
      const val = (state.answers[q.id] ?? "").trim();
      if (q.required && !val) {
        errors[q.id] = `Please complete ${q.label.toLowerCase()}.`;
      }
    }

    if (manualPaymentEnabled && selectedOption && selectedOption.payTodayPoisha > 0n) {
      const cleanTrx = normalizeBkashTransactionId(transactionId);
      if (!bkashTransactionIdPattern.test(cleanTrx)) {
        errors.transactionId = "Enter the bKash Transaction ID from your payment receipt.";
      }
    }

    if (!policyAccepted) {
      errors.policyAccepted = "Accept the enrollment terms and privacy policy before continuing.";
    }

    setFieldErrors(errors);
    const firstKey = Object.keys(errors)[0];
    if (firstKey && typeof document !== "undefined") {
      const targetId =
        firstKey === "fullName"
          ? "enroll-full-name"
          : firstKey === "email"
            ? "enroll-email"
            : firstKey === "whatsapp"
              ? "enroll-whatsapp"
              : firstKey === "transactionId"
                ? "enroll-manual-trx"
                : firstKey === "policyAccepted"
                  ? "enroll-policy-consent"
                  : `enroll-question-${firstKey}`;
      requestAnimationFrame(() => document.getElementById(targetId)?.focus());
    }
    return Object.keys(errors).length === 0;
  };

  const handleSubmitDetails = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      submissionLock.current ||
      isSubmitting ||
      !selectedCourse ||
      !selectedBatch ||
      !selectedOption
    ) {
      return;
    }

    if (!validateForm()) {
      setSubmitError("Check the highlighted fields below before continuing.");
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    const finishLoading = startLoading("Preparing payment checkout");

    try {
      const isFree = selectedOption.payTodayPoisha === 0n;
      const startFn = onStartCheckout ?? defaultStartCheckout;
      const questionVersion = config.programQuestionVersions?.[selectedCourse.id];
      const payload: EnrollmentSubmissionPayload = {
        courseId: selectedCourse.id,
        batchId: selectedBatch.id,
        fullName: state.fullName.trim(),
        email: state.email.trim(),
        whatsapp: state.whatsapp.trim(),
        answers: state.answers,
        ...(manualPaymentEnabled && !isFree
          ? { transactionId: normalizeBkashTransactionId(transactionId) }
          : {}),
        ...(questionVersion !== undefined ? { questionVersion } : {}),
        expectedPayablePoisha: Number(selectedOption.payTodayPoisha),
        expectedTotalFeePoisha: Number(selectedOption.totalFeePoisha),
        paymentOption: selectedOption.option,
        policyAccepted: true,
      };

      const res = await startFn(payload);
      if (res.isFree || !res.checkoutUrl) {
        const freeOutcome: EnrollmentOutcomeSummary = {
          outcome: res.status === "confirmed" ? "confirmed" : "pending",
          applicationReference: res.applicationReference,
          courseTitle: selectedCourse.title,
          batchName: selectedBatch.name,
          payablePoisha: Number(selectedOption.payTodayPoisha),
          paymentMethod: isFree ? "free" : "bkash",
          status: res.status,
          holdExpiresAt: res.holdExpiresAt ?? null,
          canRetry: false,
          outcomeToken: res.outcomeToken ?? "",
          paymentOption: selectedOption.option,
          agreedTotalFeePoisha: Number(selectedOption.totalFeePoisha),
          verifiedPaidPoisha: isFree ? 0 : undefined,
          outstandingPoisha: Number(selectedOption.remainingBalancePoisha),
        };
        setOutcome(freeOutcome);
        setActiveStep("payment");
        return;
      }

      if (onRedirectToCheckout) {
        onRedirectToCheckout(res.checkoutUrl);
      } else {
        window.location.assign(res.checkoutUrl);
      }
    } catch (err) {
      const e = err as Error;
      if (e.name === "FEE_CHANGED" || e.name === "BOOKING_DEADLINE_REQUIRED") {
        setSubmitError(e.message);
        setActiveStep("choose");
      } else {
        setSubmitError(
          e.message || "Unable to continue to bKash right now. Please try again shortly."
        );
      }
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
      finishLoading();
    }
  };

  const handleRetryPayment = async (acceptRegularPoisha?: number) => {
    if (!outcome || retrying) return;
    setRetrying(true);
    setRetryError(null);
    const finishLoading = startLoading("Restarting bKash checkout");
    try {
      const retryFn = onRetryCheckout ?? defaultRetryCheckout;
      const res = await retryFn({
        applicationReference: outcome.applicationReference,
        outcomeToken: outcome.outcomeToken,
        ...(acceptRegularPoisha !== undefined
          ? { acceptRegularFeePoisha: acceptRegularPoisha }
          : {}),
      });
      setReQuoteRegularPoisha(null);
      if (onRedirectToCheckout) {
        onRedirectToCheckout(res.checkoutUrl);
      } else {
        window.location.assign(res.checkoutUrl);
      }
    } catch (err) {
      const e = err as Error & { regularFeePoisha?: number };
      if (e.name === "QUOTE_EXPIRED" && typeof e.regularFeePoisha === "number") {
        setReQuoteRegularPoisha(e.regularFeePoisha);
      } else {
        setRetryError(e.message || "Unable to restart payment right now.");
      }
    } finally {
      setRetrying(false);
      finishLoading();
    }
  };

  return (
    <div className={styles.root}>
      <AdmissionsStepper
        activeStep={activeStep}
        completedSteps={completedSteps}
        onSelectStep={(step) => {
          if (step === "choose" && activeStep === "details") handleBackToOptions();
        }}
      />

      {invalidOutcomeNotice && !outcome && (
        <div className={styles.container}>
          <div role="status" className={`${styles.warningBanner} mt-6`}>
            <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              We could not verify that checkout link. Check your Application Status using your email
              address or start an application below.
            </span>
          </div>
        </div>
      )}

      {activeStep === "choose" && (
        <PaymentOptionStep
          selectedCourse={selectedCourse}
          selectedBatch={selectedBatch}
          shortCourseTitle={selectedCourse ? shortCourseLabel(selectedCourse) : ""}
          intakeLabel={selectedBatch ? shortIntakeLabel(selectedBatch) : ""}
          eligibleIntakes={eligibleIntakes}
          showIntakePicker={showIntakePicker}
          onToggleIntakePicker={() => setShowIntakePicker((v) => !v)}
          onSelectIntake={handleSelectIntake}
          resolvedPricing={resolvedPricing}
          selectedOptionCode={selectedOptionCode}
          nowMs={nowMs}
          isRefreshingPricing={isRefreshingPricing}
          mentors={currentMentors}
          programStats={programStats}
          supportWhatsappHref={supportWhatsappHref}
          unavailableMessage={unavailableMessage}
          submitError={submitError}
          canSubmitOnline={canSubmitOnline}
          submissionClosedMessage={submissionClosedMessage}
          onChooseOption={handleChooseOption}
        />
      )}

      {activeStep === "details" &&
        selectedCourse &&
        selectedBatch &&
        resolvedPricing &&
        selectedOption && (
          <DetailsPaymentStep
            shortCourseTitle={shortCourseLabel(selectedCourse)}
            intakeLabel={shortIntakeLabel(selectedBatch)}
            resolvedPricing={resolvedPricing}
            selectedOption={selectedOption}
            questions={questions}
            state={state}
            manualPaymentEnabled={manualPaymentEnabled}
            canSubmitOnline={canSubmitOnline}
            config={config}
            supportWhatsappHref={supportWhatsappHref}
            transactionId={transactionId}
            policyAccepted={policyAccepted}
            isSubmitting={isSubmitting}
            submitError={submitError}
            fieldErrors={fieldErrors}
            onBackToOptions={handleBackToOptions}
            onUpdateField={(field, value) => {
              setState((prev) => ({ ...prev, [field]: value }));
              setFieldErrors((prev) => {
                const next = { ...prev };
                delete next[field];
                return next;
              });
            }}
            onUpdateAnswer={(qId, value) => {
              setState((prev) => ({ ...prev, answers: { ...prev.answers, [qId]: value } }));
              setFieldErrors((prev) => {
                const next = { ...prev };
                delete next[qId];
                return next;
              });
            }}
            onChangeTransactionId={(val) => {
              setTransactionId(val);
              setFieldErrors((prev) => {
                const next = { ...prev };
                delete next.transactionId;
                return next;
              });
            }}
            onChangePolicyAccepted={(accepted) => {
              setPolicyAccepted(accepted);
              setFieldErrors((prev) => {
                const next = { ...prev };
                delete next.policyAccepted;
                return next;
              });
            }}
            onSubmit={handleSubmitDetails}
          />
        )}

      {activeStep === "payment" && outcome && (
        <PaymentOutcomeStep
          outcome={outcome}
          checkoutReceiptAvailable={checkoutReceiptAvailable}
          retrying={retrying}
          retryError={retryError}
          reQuoteRegularPoisha={reQuoteRegularPoisha}
          onRetryPayment={handleRetryPayment}
          onResetToStart={() => {
            setOutcome(null);
            setSelectedOptionCode(null);
            setActiveStep("choose");
          }}
        />
      )}
    </div>
  );
}
