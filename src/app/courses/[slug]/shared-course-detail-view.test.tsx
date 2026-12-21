// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getBatchRepository, getCourseRepository, getHomeRepository } from "@/lib/content";
import { getCourseMentorRoster } from "@/lib/mentors";
import { CourseDetailView } from "./course-detail-view";

vi.mock("next/font/google", () => ({
  IBM_Plex_Sans: () => ({ variable: "font-mto-num" }),
}));

afterEach(() => {
  cleanup();
});

describe("SharedCourseDetailView for MTO and IRGP", () => {
  it("preserves MTO Readiness sections, pricing, process, and FAQs", async () => {
    const [course, batches, mentors, stories, faqs] = await Promise.all([
      getCourseRepository().getCourseById("mto-readiness"),
      getBatchRepository().getBatchesByCourseId("mto-readiness"),
      getHomeRepository().getMentors(),
      getHomeRepository().getReviews(),
      getHomeRepository().getFaqs(),
    ]);
    expect(course).toBeDefined();
    const mtoMentors = getCourseMentorRoster(mentors, course!);

    render(
      <CourseDetailView
        course={course!}
        batch={batches[0]}
        eligibleBatches={batches}
        mentors={mtoMentors}
        stories={stories}
        faqs={faqs}
        submissionEnabled
      />
    );

    expect(screen.getByRole("heading", { level: 1, name: /MTO Readiness Program/i })).toBeDefined();
    expect(screen.getByTestId("mto-curriculum")).toBeDefined();
    expect(screen.getByTestId("mto-how-it-works")).toBeDefined();
    expect(screen.getByTestId("mto-assessment")).toBeDefined();
    expect(screen.getByTestId("mto-tuition")).toBeDefined();
    expect(screen.getByTestId("mto-faq")).toBeDefined();

    const nav = screen.getByRole("navigation", { name: "On this course page" });
    expect(within(nav).getAllByRole("button")).toHaveLength(9);
  });

  it("renders IRGP using the shared visual system with IRGP-only data and no MTO defaults", async () => {
    const [course, batches, mentors, stories, faqs] = await Promise.all([
      getCourseRepository().getCourseById("irgp"),
      getBatchRepository().getBatchesByCourseId("irgp"),
      getHomeRepository().getMentors(),
      getHomeRepository().getReviews(),
      getHomeRepository().getFaqs(),
    ]);
    expect(course).toBeDefined();
    const irgpMentors = getCourseMentorRoster(mentors, course!);

    render(
      <CourseDetailView
        course={course!}
        batch={batches[0]}
        eligibleBatches={[]}
        mentors={irgpMentors}
        stories={stories}
        faqs={faqs}
        submissionEnabled
      />
    );

    expect(
      screen.getByRole("heading", { level: 1, name: /Industry Readiness Graduate Program/i })
    ).toBeDefined();
    expect(screen.getAllByText(/Completed Program · IRGP/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("mto-curriculum")).toBeDefined();
    expect(screen.getByTestId("mto-assessment")).toBeDefined();
    expect(screen.getByTestId("mto-tuition")).toBeDefined();

    // IRGP omits MTO-specific 7-step enrollment workflow, projected seat meter, and unconfirmed FAQs
    expect(screen.queryByTestId("mto-how-it-works")).toBeNull();
    expect(screen.queryByTestId("mto-campaign-projection")).toBeNull();
    expect(screen.queryByTestId("mto-faq")).toBeNull();
    expect(screen.queryByText(/BDT 7,500/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /Confirm your seat/i })).toBeNull();

    // Sticky navigation stays synchronized with rendered sections
    const nav = screen.getByRole("navigation", { name: "On this course page" });
    expect(within(nav).queryByRole("button", { name: "How it works" })).toBeNull();
    expect(within(nav).queryByRole("button", { name: "FAQ" })).toBeNull();
  });
});
