"use client";

import { Reveal } from "@/components/ui/reveal";
import React from "react";
import { Compass } from "lucide-react";
import type { Course, Batch, Mentor } from "@/lib/content";
import { getCourseMentorRoster } from "@/lib/mentors";
import { CourseCard } from "./course-card";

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
  const isOnlineBatch = (course: Course) => {
    const batch = batchLookup.get(course.id);
    const venue = (batch?.venue || course.venue || "").toLowerCase();
    return venue.includes("online");
  };
  const allOpenOnline = openBatchCount > 0 && openCourses.every(isOnlineBatch);
  const allOpenOffline = openBatchCount > 0 && openCourses.every((c) => !isOnlineBatch(c));
  const openModeLabel = allOpenOnline ? "Online" : allOpenOffline ? "Offline" : "";

  const gridColumnsClass =
    eligibleCourses.length >= 3
      ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
      : "grid-cols-1 md:grid-cols-2";

  return (
    <section
      id="courses"
      aria-labelledby="courses-heading"
      className="py-14 sm:py-16 lg:py-20 bg-surface-base border-b border-border-subtle font-sans"
    >
      <Reveal className="w-full max-w-[86rem] mx-auto px-6">
        {/* Section Header aligned cleanly with card grid edges */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12 pb-6 border-b border-[#D6E6E9]">
          <div>
            <p className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#086477]">
              <span className="inline-block w-6 h-px bg-current" aria-hidden="true" />
              <span>LEARN WITH LNA</span>
            </p>
            <h2
              id="courses-heading"
              className="mt-2.5 text-4xl sm:text-5xl lg:text-[54px] font-sans font-bold tracking-[-0.045em] leading-[0.99] text-[#172E35]"
            >
              Courses &amp; Programs
            </h2>
            <p className="mt-3 text-sm sm:text-base font-medium text-[#3D5A62] max-w-xl leading-relaxed">
              Practical batches guided by corporate directors, founders, and industry
              practitioners.
            </p>
          </div>

          {eligibleCourses.length > 0 && openBatchCount > 0 && (
            <div className="shrink-0">
              <span className="inline-flex items-center gap-2 rounded-lg bg-surface-base border border-[#086477]/25 px-3.5 py-2 text-xs font-bold tracking-[0.02em] text-[#086477] shadow-[-4px_-4px_10px_rgba(255,255,255,0.92),4px_4px_10px_rgba(8,75,90,0.09)]">
                <Compass className="h-3.5 w-3.5 shrink-0 text-[#086477]" aria-hidden="true" />
                <span>
                  {openBatchCount}
                  {openModeLabel ? ` ${openModeLabel}` : ""}{" "}
                  {openBatchCount === 1 ? "Batch" : "Batches"} · Upcoming
                </span>
              </span>
            </div>
          )}
        </div>

        {/* Header-Aligned Editorial Split Grid */}
        {eligibleCourses.length > 0 ? (
          <div className={`grid ${gridColumnsClass} gap-6 lg:gap-8 items-stretch`}>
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
