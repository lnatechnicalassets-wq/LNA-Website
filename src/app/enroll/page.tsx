import React, { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getHomeRepository } from "@/lib/content";
import { getEnrollmentConfig } from "@/lib/enrollment/config";
import { getCourseMentorRoster, getMentorAvatar } from "@/lib/mentors";
import {
  loadBatchPricingConfigsMap,
  serializeBatchPricingConfig,
} from "@/server/admin/batch-pricing";
import { getPublicMentors } from "@/server/catalog/mentors";
import {
  checkoutReceiptCookieName,
  getAuthorizedCheckoutReceipt,
} from "@/server/enrollment/checkout-receipt";
import { getEnrollmentRuntimeConfig } from "@/server/enrollment/config";
import { loadProgramQuestionSets } from "@/server/enrollment/program-questions";
import {
  getEnrollmentOutcomeSummaryByToken,
  getPublicCatalogFromSupabase,
} from "@/server/enrollment/service";
import { EnrollmentLoading } from "./enrollment-loading";
import { EnrollmentView } from "./enrollment-view";
import type { AdmissionsMentorCard } from "./payment-option-step";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Program Enrollment — Lead Nation Academy",
  description:
    "Choose your payment option and complete your application for Lead Nation Academy's executive training programs.",
  openGraph: {
    title: "Program Enrollment — Lead Nation Academy",
    description:
      "Choose your payment option and complete your application for Lead Nation Academy's executive training programs.",
  },
};

function singleQueryParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.length > 0) return value[0];
  return undefined;
}

export default async function EnrollPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const catalogPromise = getPublicCatalogFromSupabase().catch(() => ({ courses: [], batches: [] }));
  const mentorsPromise = getPublicMentors().catch(() => []);
  const contactPromise = getHomeRepository()
    .getContactConfig()
    .catch(() => null);
  const outcomePromise = searchParams.then(async (params) => {
    const outcomeParam = singleQueryParam(params.outcome);
    const initialOutcome = await getEnrollmentOutcomeSummaryByToken(
      outcomeParam,
      singleQueryParam(params.ref),
      singleQueryParam(params.token)
    );
    return { initialOutcome, invalidOutcomeNotice: outcomeParam === "invalid" && !initialOutcome };
  });

  const catalogWithExtras = catalogPromise.then(async ({ courses, batches }) => {
    const [questionConfig, pricingConfigs] = await Promise.all([
      loadProgramQuestionSets(courses.map((course) => course.id)).catch(() => null),
      loadBatchPricingConfigsMap(batches).catch(() => ({})),
    ]);
    return { courses, batches, questionConfig, pricingConfigs };
  });

  const [
    { courses, batches, questionConfig, pricingConfigs },
    allMentors,
    contactConfig,
    { initialOutcome, invalidOutcomeNotice },
  ] = await Promise.all([catalogWithExtras, mentorsPromise, contactPromise, outcomePromise]);

  let checkoutReceiptAvailable = false;
  if (initialOutcome?.outcome === "confirmed" && initialOutcome.payablePoisha > 0) {
    const ref = initialOutcome.applicationReference;
    const grant = (await cookies()).get(checkoutReceiptCookieName(ref))?.value;
    checkoutReceiptAvailable = Boolean(
      await getAuthorizedCheckoutReceipt(ref, grant).catch(() => null)
    );
  }

  const batchPricingMap = Object.fromEntries(
    Object.entries(pricingConfigs).map(([batchId, cfg]) => [
      batchId,
      serializeBatchPricingConfig(cfg),
    ])
  );

  const courseMentorsMap: Record<string, AdmissionsMentorCard[]> = {};
  for (const course of courses) {
    const roster = getCourseMentorRoster(allMentors, course, courses);
    courseMentorsMap[course.id] = roster.map((mentor, index) => ({
      id: mentor.id,
      name: mentor.name,
      role: mentor.role,
      organization: mentor.organization,
      portraitSrc: getMentorAvatar(mentor, index),
    }));
  }

  const runtime = getEnrollmentRuntimeConfig();
  const baseConfig = getEnrollmentConfig();
  const effectiveConfig = {
    ...baseConfig,
    ...(questionConfig ?? { programQuestions: {}, programQuestionVersions: {} }),
    payment: {
      ...baseConfig.payment,
      submissionEnabled: runtime.submissionEnabled && questionConfig !== null,
      bankTransfer: {
        ...baseConfig.payment.bankTransfer,
        enabled: false,
      },
    },
  };

  return (
    <Suspense fallback={<EnrollmentLoading />}>
      <EnrollmentView
        courses={courses}
        batches={batches}
        config={effectiveConfig}
        batchPricingMap={batchPricingMap}
        courseMentorsMap={courseMentorsMap}
        supportWhatsappHref={contactConfig?.whatsapp ?? null}
        checkoutMode={runtime.checkoutMode}
        sandboxPaymentEnabled={runtime.sandboxPaymentEnabled}
        manualPaymentEnabled={runtime.manualPaymentEnabled}
        freeRegistrationEnabled={questionConfig !== null}
        checkoutReceiptAvailable={checkoutReceiptAvailable}
        initialOutcome={initialOutcome}
        invalidOutcomeNotice={invalidOutcomeNotice}
        initialNowMs={Date.now()}
      />
    </Suspense>
  );
}
