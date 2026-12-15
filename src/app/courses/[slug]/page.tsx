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

// Use an explicit public URL so social crawlers can resolve the MTO preview image.
const MTO_PAGE_URL = "https://www.lnabd.org/courses/mto-readiness";
const MTO_PREVIEW_IMAGE_URL = "https://www.lnabd.org/images/social/mto-readiness-og.jpg";
const MTO_META_TITLE = "MTO Readiness Program | Lead Nation Academy";
const MTO_META_DESCRIPTION =
  "Prepare for Management Trainee Officer roles with 16 live sessions, 2 industry visits, aptitude-test practice, case interviews and industry mentorship.";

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

  if (slug === "mto-readiness") {
    return {
      title: MTO_META_TITLE,
      description: MTO_META_DESCRIPTION,
      alternates: { canonical: MTO_PAGE_URL },
      robots: { index: true, follow: true },
      openGraph: {
        title: MTO_META_TITLE,
        description: MTO_META_DESCRIPTION,
        url: MTO_PAGE_URL,
        siteName: "Lead Nation Academy",
        locale: "en_US",
        type: "website",
        images: [
          {
            url: MTO_PREVIEW_IMAGE_URL,
            width: 1200,
            height: 630,
            type: "image/jpeg",
            alt: "MTO Readiness Program by Lead Nation Academy featuring five industry mentors",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: MTO_META_TITLE,
        description: MTO_META_DESCRIPTION,
        images: [MTO_PREVIEW_IMAGE_URL],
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
