"use client";

import { Reveal } from "@/components/ui/reveal";
import React from "react";
import { Compass } from "lucide-react";
import type { Course, Batch, Mentor } from "@/lib/content";
import { getCourseMentorRoster } from "@/lib/mentors";
import { CourseCard } from "./course-card";
import { CourseShowcaseCarousel } from "./course-showcase-carousel";
import showcaseStyles from "./course-showcase-carousel.module.css";

export interface CoursesSectionProps {
  courses: Course[];
  batches: Batch[];
  mentors?: Mentor[];
}

export function CoursesSection({ courses, batches, mentors = [] }: CoursesSectionProps) {
  // Prefer open_for_enrollment batches when multiple batches exist for a course (FR-CRS-004)
  const batchLookup = new Map<string, Batch>();
  for (const batch of batches) {
    if (!batchLookup.has(batch.courseId) || batch.status === "open_for_enrollment") {
      batchLookup.set(batch.courseId, batch);
    }
  }

  // Preserve flagship ordering, but never hide newly published courses or courses without a batch.
  const targetIds = ["mto-readiness", "irgp"];
  const priority = (id: string) =>
    targetIds.includes(id) ? targetIds.indexOf(id) : targetIds.length;
  const eligibleCourses = courses
    .filter((course) => course.status === "published")
    .sort((a, b) => priority(a.id) - priority(b.id));

  const openCourses = eligibleCourses.filter(
    (course) => batchLookup.get(course.id)?.status === "open_for_enrollment"
  );
  const openBatchCount = openCourses.length;

  const gridColumnsClass =
    eligibleCourses.length >= 3
      ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
      : "grid-cols-1 md:grid-cols-2";
  const useFolio =
    eligibleCourses.length >= 2 &&
    eligibleCourses[0].id === "mto-readiness" &&
    eligibleCourses[1].id === "irgp";

  return (
    <section
      id="courses"
      aria-labelledby="courses-heading"
      className={`${useFolio ? showcaseStyles.section : "bg-surface-base"} pt-14 pb-20 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 border-b border-border-subtle font-sans`}
    >
      <Reveal className="lna-home-rail" variant="courses">
        {!useFolio && (
          <div
            data-reveal-item
            className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-14 lg:mb-16 pb-8 border-b border-[#D6E6E9]"
          >
            <div>
              <p className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#086477]">
                <span className="inline-block w-6 h-px bg-current" aria-hidden="true" />
                <span>LEARN WITH LNA</span>
              </p>
              <h2
                id="courses-heading"
                className="mt-3 text-4xl sm:text-5xl lg:text-[54px] font-sans font-bold tracking-[-0.045em] leading-[1.03] text-[#172E35]"
              >
                Courses &amp; Programs
              </h2>
              <p className="mt-5 text-base font-medium text-[#3D5A62] max-w-xl leading-relaxed">
                Practical batches guided by corporate directors, founders, and industry
                practitioners.
              </p>
            </div>

            {eligibleCourses.length > 0 && openBatchCount > 0 && (
              <div className="shrink-0">
                <span className="inline-flex items-center gap-2 rounded-lg bg-white border border-[#086477]/20 px-3.5 py-2 text-xs font-bold tracking-[0.02em] text-[#086477] shadow-sm">
                  <Compass className="h-3.5 w-3.5 shrink-0 text-[#086477]" aria-hidden="true" />
                  <span>
                    {openBatchCount} {openBatchCount === 1 ? "Batch" : "Batches"} · Upcoming
                  </span>
                </span>
              </div>
            )}
          </div>
        )}

        {useFolio ? (
          <>
            <CourseShowcaseCarousel
              entries={
                eligibleCourses.slice(0, 2).map((course) => ({
                  course,
                  batch: batchLookup.get(course.id),
                  mentors: getCourseMentorRoster(mentors, course),
                })) as [
                  { course: Course; batch?: Batch; mentors: Mentor[] },
                  { course: Course; batch?: Batch; mentors: Mentor[] },
                ]
              }
            />
            {eligibleCourses.length > 2 && (
              <div className={`grid ${gridColumnsClass} gap-7 lg:gap-10 mt-9`}>
                {eligibleCourses.slice(2).map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    batch={batchLookup.get(course.id)}
                    mentors={getCourseMentorRoster(mentors, course)}
                  />
                ))}
              </div>
            )}
          </>
        ) : eligibleCourses.length > 0 ? (
          <div
            data-reveal-item
            className={`grid ${gridColumnsClass} gap-7 lg:gap-10 items-stretch min-w-0`}
          >
            {eligibleCourses.map((course, idx) => {
              const batch = batchLookup.get(course.id);
              const courseMentors = getCourseMentorRoster(mentors, course);

              return (
                <CourseCard
                  key={course.id}
                  course={course}
                  batch={batch}
                  mentors={courseMentors}
                  priority={idx < 2}
                />
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 px-4 rounded-2xl bg-surface-card border border-border-subtle">
            <p className="text-lg font-semibold text-text-primary">
              No batches currently open for enrollment.
            </p>
            <p className="mt-2 text-sm text-text-secondary">
              Please check back soon or reach out directly to LNA Admissions for upcoming batch
              schedules.
            </p>
          </div>
        )}
      </Reveal>
    </section>
  );
}

// Retain backward compatibility alias
export const FeaturedCoursesSection = CoursesSection;
