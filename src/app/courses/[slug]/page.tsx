import React, { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  canBatchAcceptApplications,
  getBatchPayablePoisha,
  getBatchRepository,
  getCourseRepository,
  getHomeRepository,
} from "@/lib/content";
import { getCourseMentorRoster } from "@/lib/mentors";
import { getCourseDefinition } from "@/lib/courses/registry";
import { getPublicMentors } from "@/server/catalog/mentors";
import { getArchivedCatalogSlugs } from "@/server/catalog/visibility";
import { getEnrollmentRuntimeConfig } from "@/server/enrollment/config";
import { hasConfiguredSupabaseServerEnv } from "@/server/supabase/clients";
import { getPublicCatalogFromSupabase } from "@/server/enrollment/service";
import { CourseDetailView } from "./course-detail-view";

export const dynamic = "force-dynamic";

const getCourseDetailCatalog = cache(() =>
  getPublicCatalogFromSupabase().catch(() => ({ courses: [], batches: [] }))
);

interface CoursePageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ tab?: string | string[] }>;
}

export async function generateStaticParams() {
  const courseRepo = getCourseRepository();
  const courses = await courseRepo.getAllCourses();
  return courses.filter((c) => c.status === "published").map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: CoursePageProps): Promise<Metadata> {
  const { slug } = await params;
  const courseRepo = getCourseRepository();
  const live = hasConfiguredSupabaseServerEnv();
  const [liveCatalog, repoCourse, archived] = await Promise.all([
    getCourseDetailCatalog(),
    live ? Promise.resolve(null) : courseRepo.getCourseById(slug),
    live
      ? Promise.resolve({ courses: new Set<string>(), batches: new Set<string>() })
      : getArchivedCatalogSlugs(),
  ]);
  const course =
    liveCatalog.courses.find((item) => item.id === slug) ??
    (hasConfiguredSupabaseServerEnv() ? null : repoCourse);

  if (archived.courses.has(slug) || !course || course.status !== "published") {
    return {
      title: "Course Not Found — Lead Nation Academy",
    };
  }

  const definition = getCourseDefinition(slug);
  if (definition) {
    return {
      title: definition.metadata.title,
      description: definition.metadata.description,
      alternates: { canonical: definition.metadata.canonicalUrl },
      robots: { index: true, follow: true },
      openGraph: {
        title: definition.metadata.title,
        description: definition.metadata.description,
        url: definition.metadata.canonicalUrl,
        siteName: "Lead Nation Academy",
        locale: "en_US",
        type: "website",
        images: [
          {
            url: definition.metadata.ogImageUrl,
            width: 1200,
            height: 630,
            type: "image/jpeg",
            alt: definition.metadata.ogImageAlt,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: definition.metadata.title,
        description: definition.metadata.description,
        images: [definition.metadata.ogImageUrl],
      },
    };
  }

  return {
    title: `${course.title} — Lead Nation Academy`,
    description: course.subtitle || course.summary || course.description,
  };
}

export default async function CourseDetailPage({ params, searchParams }: CoursePageProps) {
  const { slug } = await params;
  const { tab } = (await searchParams) ?? {};
  const courseRepo = getCourseRepository();
  const batchRepo = getBatchRepository();
  const homeRepo = getHomeRepository();
  const live = hasConfiguredSupabaseServerEnv();

  const [liveCatalog, repoCourse, repoBatches, allMentors, archived, stories, faqs] =
    await Promise.all([
      getCourseDetailCatalog(),
      live ? Promise.resolve(null) : courseRepo.getCourseById(slug),
      live ? Promise.resolve([]) : batchRepo.getBatchesByCourseId(slug),
      getPublicMentors(),
      live
        ? Promise.resolve({ courses: new Set<string>(), batches: new Set<string>() })
        : getArchivedCatalogSlugs(),
      homeRepo.getReviews().catch(() => []),
      homeRepo.getFaqs().catch(() => []),
    ]);
  const runtime = getEnrollmentRuntimeConfig();

  const liveCourse = liveCatalog.courses.find((c) => c.id === slug) ?? null;
  const liveBatches = liveCatalog.batches.filter((b) => b.courseId === slug);
  const usesLiveCatalogForCourse = Boolean(liveCourse || liveBatches.length > 0);
  const course = liveCourse ?? (hasConfiguredSupabaseServerEnv() ? null : repoCourse);
  const batches = (usesLiveCatalogForCourse ? liveBatches : repoBatches).filter(
    (batch) => !archived.batches.has(batch.id)
  );
  const serverCatalogReadyForCourse = Boolean(liveCourse);

  if (archived.courses.has(slug) || !course || course.status !== "published") {
    notFound();
    return null;
  }

  const allEligibleBatches = batches.filter((batch) => canBatchAcceptApplications(batch));
  const freeEligibleBatches = liveCourse
    ? allEligibleBatches.filter((batch) => getBatchPayablePoisha(batch) === 0)
    : [];
  const eligibleBatches = runtime.submissionEnabled ? allEligibleBatches : freeEligibleBatches;
  const activeBatch =
    eligibleBatches[0] ?? batches.find((b) => b.status === "open_for_enrollment") ?? batches[0];

  // Course mentors (resolved via shared canonical roster lookup from course.mentorIds)
  const courseMentors = getCourseMentorRoster(allMentors, course);

  return (
    <CourseDetailView
      course={course}
      batch={activeBatch}
      eligibleBatches={eligibleBatches}
      mentors={courseMentors}
      stories={stories}
      faqs={faqs}
      initialTab={tab === "curriculum" ? "curriculum" : "overview"}
      submissionEnabled={
        (runtime.submissionEnabled && serverCatalogReadyForCourse) || freeEligibleBatches.length > 0
      }
    />
  );
}
