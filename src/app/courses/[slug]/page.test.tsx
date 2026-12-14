import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within, act } from "@testing-library/react";
import * as catalogService from "@/server/enrollment/service";
import * as visibility from "@/server/catalog/visibility";
import * as runtimeConfig from "@/server/enrollment/config";
import { getHomeRepository, type Course, type Batch } from "@/lib/content";
import { CourseOverviewHero } from "./course-overview-hero";
import { getCourseMentorRoster, getMentorCompanyLogo } from "@/lib/mentors";
import CourseDetailPage, { generateMetadata, generateStaticParams } from "./page";

// Mock next/navigation notFound
vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
}));

const testProvenance = {
  class: "B" as const,
  verified: false,
  source: "Test fixture",
  verifiedBy: null,
  verifiedOn: null,
};

const mtoCourseFixture: Course = {
  id: "mto-readiness",
  title: "MTO Readiness Program",
  subtitle: "Graduate Career & Leadership Accelerator",
  category: "Career Readiness",
  summary: "Graduate Career & Leadership Accelerator",
  description:
    "An intensive leadership and career readiness accelerator for Management Trainee Officer candidates.",
  learningOutcomes: ["Aptitude mastery", "Case interviews"],
  targetAudience: ["Graduates"],
  prerequisites: ["Final-year student or graduate"],
  modules: [
    {
      id: "mod-1",
      title: "Corporate Aptitude",
      duration: "4 Sessions",
      topics: ["Analytical reasoning"],
    },
    {
      id: "mod-2",
      title: "Case Frameworks",
      duration: "4 Sessions",
      topics: ["Market entry"],
    },
  ],
  deliveryMode: "offline",
  venue: "Designated Executive Venue, Dhaka",
  status: "published",
  featured: true,
  mentorIds: ["mentor-mohammad-salekeen-ibrahim"],
  provenance: testProvenance,
};

function makeBatch(overrides: Partial<Batch> = {}): Batch {
  return {
    id: "batch-mto-2026-01",
    courseId: "mto-readiness",
    batchNumber: 1,
    name: "MTO Readiness Batch 1",
    startDate: "2026-12-01",
    endDate: "2027-01-31",
    scheduleDescription: "16 Sessions (1.5h each)",
    capacity: 30,
    enrolledCount: 18,
    seatHoldDurationMinutes: 30,
    feePoisha: 750000,
    status: "open_for_enrollment",
    venue: "Designated Executive Venue, Dhaka",
    provenance: testProvenance,
    ...overrides,
  };
}

describe("CourseDetailPage", () => {
  beforeEach(() => {
    vi.spyOn(catalogService, "getPublicCatalogFromSupabase").mockResolvedValue({
      courses: [],
      batches: [],
    });
    vi.spyOn(runtimeConfig, "getEnrollmentRuntimeConfig").mockReturnValue({
      checkoutMode: "closed",
      submissionEnabled: false,
      statusLookupEnabled: false,
      emailDispatchMode: "disabled",
      bankTransferEnabled: false,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("opens the weekly curriculum directly from the homepage campaign link", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const page = await CourseDetailPage({
      params: Promise.resolve({ slug: "mto-readiness" }),
      searchParams: Promise.resolve({ tab: "curriculum" }),
    });
    render(page);
    expect(screen.getByRole("heading", { name: /The work ahead, week by week/i })).toBeDefined();
    expect(screen.queryByRole("tablist", { name: "Course details navigation" })).toBeNull();
    expect(scrollTo).toHaveBeenCalled();
  });

  it("suppresses an archived course even when the static catalog contains it", async () => {
    vi.spyOn(visibility, "getArchivedCatalogSlugs").mockResolvedValue({
      courses: new Set(["mto-readiness"]),
      batches: new Set(),
    });
    const params = Promise.resolve({ slug: "mto-readiness" });
    expect(await CourseDetailPage({ params })).toBeNull();
    expect(await generateMetadata({ params })).toMatchObject({
      title: expect.stringContaining("Course Not Found"),
    });
  });

  it("renders approved catalog fee and hides active Enroll CTAs when public checkout is closed", async () => {
    const Component = await CourseDetailPage({
      params: Promise.resolve({ slug: "mto-readiness" }),
    });
    render(Component);

    // MTO and IRGP use the same centered, max-width course content rail.
    const courseRail = screen.getByTestId("course-overview-hero").parentElement;
    expect(courseRail?.className).toContain("max-w-7xl");
    expect(courseRail?.className).toContain("xl:max-w-340");
    expect(courseRail?.className).not.toContain("lna-home-rail");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /MTO Readiness Program/i,
      })
    ).toBeDefined();
    expect(screen.getAllByText(/Career Readiness/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("course-enrollment-status-pill").textContent).toMatch(
      /Online enrollment is coming soon/i
    );
    expect(screen.getByTestId("course-payable-fee").textContent).toBe("BDT 7,500");
    expect(screen.queryByRole("link", { name: /Confirm your seat today/i })).toBeNull();
  });

  it("places the four MTO program cards after the hero with real mentor count", async () => {
    render(await CourseDetailPage({ params: Promise.resolve({ slug: "mto-readiness" }) }));

    const hero = screen.getByTestId("course-overview-hero");
    const glance = screen.getByRole("region", { name: "Practice for the work ahead." });
    expect(hero.compareDocumentPosition(glance) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(glance).getAllByRole("listitem")).toHaveLength(4);
    expect(within(glance).getByRole("heading", { name: "Guided sessions" })).toBeDefined();
    expect(within(glance).getByText(/16 focused, 90-minute sessions/)).toBeDefined();
    expect(within(glance).getByText(/Learn from 5 working professionals/)).toBeDefined();
    expect(within(glance).getByRole("heading", { name: "Applied casework" })).toBeDefined();
    expect(within(glance).getByRole("heading", { name: "Career evidence" })).toBeDefined();
  });

  it("offers only eligible live free batches when paid checkout is closed", async () => {
    vi.spyOn(catalogService, "getPublicCatalogFromSupabase").mockResolvedValue({
      courses: [mtoCourseFixture],
      batches: [
        makeBatch(),
        makeBatch({ id: "free-batch", name: "Free batch", batchNumber: 2, feePoisha: 0 }),
      ],
    });
    render(await CourseDetailPage({ params: Promise.resolve({ slug: "mto-readiness" }) }));
    expect(screen.getByTestId("course-payable-fee").textContent).toBe("Free");
    for (const link of screen.getAllByRole("link", {
      name: /Confirm your seat today/i,
    })) {
      expect(link.getAttribute("href")).toBe("/enroll?course=mto-readiness&batch=free-batch");
    }
  });

  it("matches server discounted fee in integer poisha and shows Enroll links only when checkout and batch are open", async () => {
    vi.spyOn(runtimeConfig, "getEnrollmentRuntimeConfig").mockReturnValue({
      checkoutMode: "mock",
      submissionEnabled: true,
      statusLookupEnabled: true,
      emailDispatchMode: "disabled",
      bankTransferEnabled: false,
    });
    vi.spyOn(catalogService, "getPublicCatalogFromSupabase").mockResolvedValue({
      courses: [mtoCourseFixture],
      batches: [makeBatch({ discountFeePoisha: 550000 })],
    });

    const Component = await CourseDetailPage({
      params: Promise.resolve({ slug: "mto-readiness" }),
    });
    render(Component);

    expect(screen.queryByTestId("course-enrollment-status-pill")).toBeNull();
    expect(
      within(screen.getByTestId("course-overview-hero")).getByText(/Batch 1 enrollment/i)
    ).toBeDefined();
    expect(within(screen.getByTestId("course-overview-hero")).getByText("Open now")).toBeDefined();
    expect(within(screen.getByTestId("course-overview-hero")).queryByText("Online")).toBeNull();
    expect(screen.getByTestId("course-payable-fee").textContent).toBe("BDT 5,500");
    expect(screen.getAllByText(/BDT 7,500/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/seats left/i)).toBeNull();
    expect(screen.getAllByText(/Batch 1/i).length).toBeGreaterThanOrEqual(1);

    const enrollLinks = screen.getAllByRole("link", {
      name: /Confirm your seat(?: today)?/i,
    });
    expect(enrollLinks.length).toBeGreaterThanOrEqual(2);
    const stats = within(screen.getByTestId("course-hero-stats"));
    expect(stats.getByText("Live sessions").parentElement?.textContent).toContain("16");
    expect(stats.getByText("Industry visits").parentElement?.textContent).toContain("2");
    enrollLinks.forEach((link) => {
      expect(link.getAttribute("href")).toBe(
        "/enroll?course=mto-readiness&batch=batch-mto-2026-01"
      );
    });
  });

  it("requires a batch choice when multiple eligible batches are available", async () => {
    vi.spyOn(runtimeConfig, "getEnrollmentRuntimeConfig").mockReturnValue({
      checkoutMode: "mock",
      submissionEnabled: true,
      statusLookupEnabled: true,
      emailDispatchMode: "disabled",
      bankTransferEnabled: false,
    });
    vi.spyOn(catalogService, "getPublicCatalogFromSupabase").mockResolvedValue({
      courses: [mtoCourseFixture],
      batches: [
        makeBatch(),
        makeBatch({ id: "second-batch", name: "Second batch", batchNumber: 2, feePoisha: 0 }),
        makeBatch({ id: "full-batch", name: "Full batch", capacity: 1, enrolledCount: 1 }),
      ],
    });
    render(await CourseDetailPage({ params: Promise.resolve({ slug: "mto-readiness" }) }));
    const section = screen.getByRole("region", { name: "Available batches" });
    expect(
      within(section)
        .getByRole("link", { name: "Select MTO Readiness Batch 1" })
        .getAttribute("href")
    ).toBe("/enroll?course=mto-readiness&batch=batch-mto-2026-01");
    expect(
      within(section).getByRole("link", { name: "Select Second batch" }).getAttribute("href")
    ).toBe("/enroll?course=mto-readiness&batch=second-batch");
    expect(within(section).queryByText("Full batch")).toBeNull();
    expect(screen.getByTestId("course-payable-fee").textContent).toBe("Free to BDT 7,500");
    for (const link of screen.getAllByRole("link", { name: "Choose a batch" })) {
      expect(link.getAttribute("href")).toBe("#available-batches");
    }
    expect(screen.queryByRole("link", { name: /Confirm your seat today/i })).toBeNull();
  });

  it("disables Enroll CTA when live batch is full or upcoming even if checkout is enabled", async () => {
    vi.spyOn(runtimeConfig, "getEnrollmentRuntimeConfig").mockReturnValue({
      checkoutMode: "mock",
      submissionEnabled: true,
      statusLookupEnabled: true,
      emailDispatchMode: "disabled",
      bankTransferEnabled: false,
    });
    vi.spyOn(catalogService, "getPublicCatalogFromSupabase").mockResolvedValue({
      courses: [mtoCourseFixture],
      batches: [makeBatch({ capacity: 30, enrolledCount: 30 })],
    });

    const fullPage = await CourseDetailPage({
      params: Promise.resolve({ slug: "mto-readiness" }),
    });
    render(fullPage);

    expect(screen.getByTestId("course-enrollment-status-pill").textContent).toMatch(/Batch Full/i);
    expect(screen.queryByRole("link", { name: /Confirm your seat today/i })).toBeNull();
    cleanup();

    vi.spyOn(catalogService, "getPublicCatalogFromSupabase").mockResolvedValue({
      courses: [mtoCourseFixture],
      batches: [makeBatch({ status: "upcoming", enrolledCount: 0 })],
    });

    const upcomingPage = await CourseDetailPage({
      params: Promise.resolve({ slug: "mto-readiness" }),
    });
    render(upcomingPage);

    expect(screen.getByTestId("course-enrollment-status-pill").textContent).toMatch(
      /Upcoming Batch/i
    );
    expect(screen.queryByRole("link", { name: /Confirm your seat today/i })).toBeNull();
  });

  it("shows the eight-week MTO plan and preserves the new mentor section without old tabs", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const Component = await CourseDetailPage({
      params: Promise.resolve({ slug: "mto-readiness" }),
    });
    render(Component);

    const nav = screen.getByRole("navigation", { name: "On this course page" });
    const curriculum = screen.getByTestId("mto-curriculum");
    expect(
      within(curriculum).getByRole("heading", { name: /The work ahead, week by week/i })
    ).toBeDefined();
    expect(within(curriculum).getAllByRole("listitem")).toHaveLength(8);
    expect(within(curriculum).getByText("Sessions 10–12")).toBeDefined();
    expect(within(curriculum).getByText(/Excel analysis and a decision brief/i)).toBeDefined();
    expect(screen.queryByRole("tablist", { name: "Course details navigation" })).toBeNull();
    expect(document.getElementById("course-mentors")).not.toBeNull();
    expect(document.getElementById("course-stories")).not.toBeNull();
    expect(document.getElementById("course-faq")).not.toBeNull();
    expect(document.getElementById("course-fee")).not.toBeNull();
    expect(document.getElementById("course-stories")!.compareDocumentPosition(document.getElementById("course-fee")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.getElementById("course-fee")!.compareDocumentPosition(document.getElementById("course-faq")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      within(nav)
        .getAllByRole("button")
        .map((button) => button.textContent)
        .slice(-3)
    ).toEqual(["Stories", "Fee", "FAQ"]);
    expect(within(nav).queryByRole("button", { name: "Enroll" })).toBeNull();
    for (const name of ["Mentors", "Stories", "FAQ", "Fee"]) {
      fireEvent.click(within(nav).getByRole("button", { name }));
    }
    expect(scrollTo).toHaveBeenCalledTimes(4);
  });

  it("generates correct metadata for valid course", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "mto-readiness" }),
    });

    expect(metadata.title).toContain("MTO Readiness Program");
  });

  it("uses the published database title for a course absent from the JSON catalog", async () => {
    const course = {
      ...mtoCourseFixture,
      id: "new-published-course",
      title: "New published course",
    };
    vi.spyOn(catalogService, "getPublicCatalogFromSupabase").mockResolvedValue({
      courses: [course],
      batches: [],
    });
    const params = Promise.resolve({ slug: course.id });
    const metadata = await generateMetadata({ params });
    expect(metadata.title).toContain(course.title);
    render(await CourseDetailPage({ params }));
    expect(screen.getByRole("heading", { level: 1, name: course.title })).toBeDefined();
    expect(screen.queryByText("100% completed batch")).toBeNull();
    expect(screen.queryByText("Placement support")).toBeNull();
    expect(screen.queryByText("8 industry mentors")).toBeNull();
  });

  it("generates static parameters for catalog courses", async () => {
    const params = await generateStaticParams();
    expect(params.length).toBe(2);
    expect(params.map((p) => p.slug)).toContain("mto-readiness");
    expect(params.map((p) => p.slug)).toContain("irgp");
  });
});

describe("CourseOverviewHero", () => {
  it("normalizes each known source portrait independently without changing the underlying file", async () => {
    const mentors = getCourseMentorRoster(await getHomeRepository().getMentors(), "mto-readiness");
    for (const mentor of mentors) {
      render(
        <CourseOverviewHero
          course={mtoCourseFixture}
          mentors={[mentor]}
          fee="BDT 7,500"
          status={null}
          enrollment={null}
          schedule="16 Sessions"
          venue="Dhaka"
          onMeetMentors={vi.fn()}
        />
      );
      const card = screen.getByTestId("course-hero-portrait");
      expect(card.querySelector(`[data-portrait-framing="${mentor.id}"]`)).not.toBeNull();
      expect(card.getAttribute("aria-label")).toBe(mentor.name);
      cleanup();
    }
  });

  it("does not show a stale Nagad override for the known ASI mentor", async () => {
    const mentors = getCourseMentorRoster(await getHomeRepository().getMentors(), "mto-readiness");
    const mentor = mentors.find((item) => item.id === "mentor-syed-himyanuddin-ahmed")!;
    render(
      <CourseOverviewHero
        course={mtoCourseFixture}
        mentors={[{ ...mentor, companyLogoSrc: "/images/partners/nagad.png" }]}
        fee="BDT 7,500"
        status={null}
        enrollment={null}
        schedule="16 Sessions"
        venue="Dhaka"
        onMeetMentors={vi.fn()}
      />
    );
    const card = screen.getByTestId("course-hero-portrait");
    expect(
      card.querySelector('img[src="/images/mto-campaign/adam-smith-international.webp"]')
    ).not.toBeNull();
    expect(card.querySelector('img[src="/images/partners/nagad.png"]')).toBeNull();
  });

  it("uses a safe fallback if the source portrait is replaced with an uncalibrated path", async () => {
    const mentors = getCourseMentorRoster(await getHomeRepository().getMentors(), "mto-readiness");
    const mentor = { ...mentors[0], portraitSrc: "/images/mentors/owner-replacement.png" };
    render(
      <CourseOverviewHero
        course={mtoCourseFixture}
        mentors={[mentor]}
        fee="BDT 7,500"
        status={null}
        enrollment={null}
        schedule="16 Sessions"
        venue="Dhaka"
        onMeetMentors={vi.fn()}
      />
    );
    expect(
      screen.getByTestId("course-hero-portrait").querySelector("[data-portrait-framing]")
    ).toBeNull();
  });

  it("resolves Syed's official ASI logo even when a published record omits the image path", () => {
    expect(
      getMentorCompanyLogo({
        id: "mentor-syed-himyanuddin-ahmed",
        organization: "Adam Smith International (ASI)",
      })?.src
    ).toBe("/images/mto-campaign/adam-smith-international.webp");
  });

  it("keeps the approved pair and three distinct remaining mentors, then swaps only one slot per tick", async () => {
    const mentors = getCourseMentorRoster(await getHomeRepository().getMentors(), "mto-readiness");
    expect(mentors).toHaveLength(5);
    const ordered = [
      mentors.find((mentor) => mentor.id === "mentor-anubhab-rahman")!,
      mentors.find((mentor) => mentor.id === "mentor-mir-hasib")!,
      mentors.find((mentor) => mentor.id === "mentor-mohammad-salekeen-ibrahim")!,
      ...mentors.filter(
        (mentor) =>
          mentor.id !== "mentor-anubhab-rahman" &&
          mentor.id !== "mentor-mir-hasib" &&
          mentor.id !== "mentor-mohammad-salekeen-ibrahim"
      ),
    ];
    vi.useFakeTimers();
    try {
      render(
        <CourseOverviewHero
          course={mtoCourseFixture}
          mentors={mentors}
          fee="BDT 7,500"
          status={null}
          enrollment={null}
          schedule="16 Sessions"
          venue="Dhaka"
          dates="Dates to be announced"
          onMeetMentors={vi.fn()}
        />
      );
      const activeNames = () =>
        screen
          .getAllByTestId("course-hero-portrait")
          .map((item) => item.getAttribute("aria-label"));
      expect(activeNames()).toEqual([ordered[0].name, ordered[1].name]);
      expect(within(screen.getByTestId("course-overview-hero")).queryByText("Dhaka")).toBeNull();
      expect(
        within(screen.getByTestId("course-overview-hero")).queryByText("Dates to be announced")
      ).toBeNull();
      expect(screen.getAllByRole("button", { name: /^Show mentor:/ })).toHaveLength(3);
      expect(screen.getByText("Nagad Ltd.")).toBeDefined();
      expect(
        screen
          .getAllByTestId("course-hero-portrait")[0]
          .querySelector('img[src="/images/partners/nagad.png"]')
      ).not.toBeNull();
      act(() => vi.advanceTimersByTime(3000));
      expect(activeNames()).toEqual([ordered[2].name, ordered[1].name]);
      act(() => vi.advanceTimersByTime(3000));
      expect(activeNames()).toEqual([ordered[2].name, ordered[3].name]);
      fireEvent.click(screen.getByRole("button", { name: "Pause mentor rotation" }));
      act(() => vi.advanceTimersByTime(6000));
      expect(activeNames()).toEqual([ordered[2].name, ordered[3].name]);
      fireEvent.click(screen.getByRole("button", { name: `Show mentor: ${ordered[4].name}` }));
      expect(activeNames()).toEqual([ordered[4].name, ordered[3].name]);
      expect(screen.getAllByRole("button", { name: /^Show mentor:/ })).toHaveLength(3);
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });

  it("never auto-rotates with reduced motion, but allows manual mentor selection", async () => {
    const mentors = getCourseMentorRoster(await getHomeRepository().getMentors(), "mto-readiness");
    const firstMentor = mentors.find((mentor) => mentor.id === "mentor-anubhab-rahman")!;
    const matchMedia = vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    );
    vi.useFakeTimers();
    try {
      render(
        <CourseOverviewHero
          course={mtoCourseFixture}
          mentors={mentors}
          fee="BDT 7,500"
          status={null}
          enrollment={null}
          schedule="16 Sessions"
          venue="Dhaka"
          onMeetMentors={vi.fn()}
        />
      );
      const first = screen.getAllByTestId("course-hero-portrait")[0];
      act(() => vi.advanceTimersByTime(9000));
      expect(first.getAttribute("aria-label")).toBe(firstMentor.name);
      expect(screen.queryByRole("button", { name: "Pause mentor rotation" })).toBeNull();
      const avatar = screen.getByRole("button", { name: `Show mentor: ${mentors[3].name}` });
      act(() => avatar.focus());
      fireEvent.click(avatar);
      expect(screen.getAllByTestId("course-hero-portrait")[0].getAttribute("aria-label")).toBe(
        mentors[3].name
      );
      expect(document.activeElement).toBe(avatar);
    } finally {
      cleanup();
      vi.useRealTimers();
      matchMedia.unstubAllGlobals();
    }
  });

  it("shows two featured and three selectable mentors at phone width", async () => {
    const mentors = getCourseMentorRoster(await getHomeRepository().getMentors(), "mto-readiness");
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    try {
      render(
        <CourseOverviewHero
          course={mtoCourseFixture}
          mentors={mentors}
          fee="BDT 7,500"
          status={null}
          enrollment={null}
          schedule="16 Sessions"
          venue="Dhaka"
          onMeetMentors={vi.fn()}
        />
      );
      expect(screen.getAllByTestId("course-hero-portrait")).toHaveLength(2);
      expect(screen.getAllByRole("button", { name: /^Show mentor:/ })).toHaveLength(3);
      fireEvent.click(screen.getByRole("button", { name: `Show mentor: ${mentors[1].name}` }));
      expect(screen.getAllByTestId("course-hero-portrait")[0].getAttribute("aria-label")).toBe(
        mentors[1].name
      );
      expect(screen.getAllByRole("button", { name: /^Show mentor:/ })).toHaveLength(3);
    } finally {
      cleanup();
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
    }
  });

  it("does not manufacture faculty when the published roster is empty", () => {
    render(
      <CourseOverviewHero
        course={mtoCourseFixture}
        mentors={[]}
        fee="Fee announced soon"
        status={null}
        enrollment={null}
        schedule="Schedule announced soon"
        venue=""
        onMeetMentors={vi.fn()}
      />
    );
    expect(screen.queryAllByTestId("course-hero-portrait")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /^Show mentor:/ })).toBeNull();
    cleanup();
  });
});
