import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { act, render, screen, fireEvent, cleanup } from "@testing-library/react";
import { CourseCard } from "./course-card";
import { CoursesSection } from "./courses-section";
import { MentorQuickViewProvider } from "./mentor-quick-view-context";
import type { Course, Batch, Mentor } from "@/lib/content";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const mockCourse: Course = {
  id: "data-analytics",
  title: "Data Analytics & Business Intelligence",
  subtitle: "Executive business intelligence masterclass",
  category: "Skill Development",
  summary: "Turn data into actionable business insights with executive dashboards.",
  description: "Comprehensive offline analytics training for decision-makers.",
  learningOutcomes: [
    "Work with real enterprise datasets",
    "Build decision dashboards & reports",
    "Apply modern analytical tools",
    "Present executive findings clearly",
  ],
  targetAudience: ["Business Analysts", "Department Heads"],
  prerequisites: [],
  modules: [
    {
      id: "mod-1",
      title: "Module 1",
      duration: "4 Weeks",
      topics: ["Topics"],
    },
  ],
  deliveryMode: "offline",
  venue: "Designated Executive Venue, Dhaka",
  status: "published",
  featured: true,
  mentorIds: [],
  provenance: {
    class: "B",
    verified: false,
    source: "Test Seed",
    verifiedBy: null,
    verifiedOn: null,
  },
};

const mockBatch: Batch = {
  id: "batch-da-01",
  courseId: "data-analytics",
  batchNumber: 1,
  name: "Batch 01",
  startDate: "2026-11-28",
  endDate: "2027-01-23",
  scheduleDescription: "16 Sessions (1.5h each)",
  capacity: 25,
  enrolledCount: 5,
  seatHoldDurationMinutes: 30,
  feePoisha: 650000,
  status: "open_for_enrollment",
  venue: "Designated Executive Venue, Dhaka",
  provenance: {
    class: "B",
    verified: false,
    source: "Test Seed",
    verifiedBy: null,
    verifiedOn: null,
  },
};

const makeMockMentors = (count: number): Mentor[] => {
  return Array.from({ length: count }, (_, i) => ({
    id: `mentor-${i + 1}`,
    name: `Faculty Member ${i + 1}`,
    role: `Lead Specialist ${i + 1}`,
    organization: i % 2 === 0 ? "Eastern Bank PLC" : "Nagad Ltd.",
    bio: "Decades of executive leadership across national corporate sectors.",
    order: i + 1,
    isPlaceholder: true,
    published: true,
    provenance: {
      class: "B",
      verified: false,
      source: "Test Seed",
      verifiedBy: null,
      verifiedOn: null,
    },
  }));
};

describe("CourseCard - Editorial Split Architecture", () => {
  it("renders title, category, open seats status, logistics, 3 outcomes, and formatted poisha fee", () => {
    const mentors = makeMockMentors(3);
    render(<CourseCard course={mockCourse} batch={mockBatch} mentors={mentors} />);

    expect(screen.getByText("Data Analytics & Business Intelligence")).toBeDefined();
    expect(screen.getByText(/skill development/i)).toBeDefined();
    expect(screen.getByText("Applications Open · Batch 1")).toBeDefined();
    expect(screen.queryByText(/seats left/i)).toBeNull();
    expect(screen.getByText("16 Sessions (1.5h each)")).toBeDefined();
    expect(screen.getByText("Starts Nov 28, 2026")).toBeDefined();
    expect(screen.getByText("Designated Executive Venue, Dhaka")).toBeDefined();

    // Displays up to 3 learning outcomes (without 4th overflow)
    expect(screen.getByText("Work with real enterprise datasets")).toBeDefined();
    expect(screen.getByText("Build decision dashboards & reports")).toBeDefined();
    expect(screen.getByText("Apply modern analytical tools")).toBeDefined();
    expect(screen.queryByText("Present executive findings clearly")).toBeNull();

    // Displays integer-poisha fee
    expect(screen.getByText("BDT 6,500")).toBeDefined();
  });

  it("renders discounted fee override and free batch accurately", () => {
    const discountedBatch: Batch = {
      ...mockBatch,
      feePoisha: 750000,
      discountFeePoisha: 550000,
    };
    const { rerender } = render(
      <CourseCard course={mockCourse} batch={discountedBatch} mentors={makeMockMentors(2)} />
    );

    expect(screen.getByText("BDT 5,500")).toBeDefined();
    expect(screen.getByText("BDT 7,500")).toBeDefined();

    const freeBatch: Batch = {
      ...mockBatch,
      feePoisha: 0,
      discountFeePoisha: undefined,
    };
    rerender(<CourseCard course={mockCourse} batch={freeBatch} mentors={makeMockMentors(2)} />);

    expect(screen.getByText("Free")).toBeDefined();
  });

  it("renders a date announcement instead of an unconfirmed start date for MTO Batch 1", () => {
    const mtoCourse: Course = {
      ...mockCourse,
      id: "mto-readiness",
      title: "MTO Readiness Program",
    };
    const mtoBatch: Batch = {
      ...mockBatch,
      id: "batch-mto-2026-01",
      courseId: "mto-readiness",
      batchNumber: 1,
      startDate: "2026-12-01",
    };

    render(<CourseCard course={mtoCourse} batch={mtoBatch} mentors={makeMockMentors(2)} />);

    expect(screen.getByText("Dates to be announced")).toBeDefined();
    expect(screen.queryByText(/Starts Dec 1, 2026/i)).toBeNull();
  });

  it("renders completed batch milestone and Program Story CTA for completed batches", () => {
    const completedBatch: Batch = {
      ...mockBatch,
      enrolledCount: 40,
      capacity: 40,
      feePoisha: 0,
      status: "completed",
    };

    render(<CourseCard course={mockCourse} batch={completedBatch} mentors={makeMockMentors(4)} />);

    expect(screen.getByText("Completed · Batch 1")).toBeDefined();
    expect(screen.getByText("40 Graduates · Batch 1")).toBeDefined();
    expect(screen.getByText("Program Story")).toBeDefined();
    expect(screen.queryByText("Program Fee")).toBeNull();
  });

  it("shows up to 5 mentor avatars with 44px touch targets and summarizes overflow beyond 5", () => {
    const mentors5 = makeMockMentors(5);
    const { rerender } = render(
      <CourseCard course={mockCourse} batch={mockBatch} mentors={mentors5} />
    );

    expect(screen.getByText("5 Industry Mentors")).toBeDefined();
    expect(screen.getByText("Eastern Bank PLC & Nagad Ltd.")).toBeDefined();
    expect(screen.queryByText(/^\+\d+$/)).toBeNull();

    const fiveButtons = screen.getAllByRole("button", { name: /view mentor profile:/i });
    expect(fiveButtons).toHaveLength(5);
    expect(fiveButtons[0].className).toContain("w-11");
    expect(fiveButtons[0].className).toContain("h-11");

    // 8 mentors: displays 4 interactive avatars + "+4" overflow indicator
    rerender(<CourseCard course={mockCourse} batch={mockBatch} mentors={makeMockMentors(8)} />);
    expect(screen.getByText("8 Industry Mentors")).toBeDefined();
    expect(screen.getAllByRole("button", { name: /view mentor profile:/i })).toHaveLength(4);
    expect(screen.getByText("+4")).toBeDefined();
  });

  it("opens mentor quick-view modal when clicking a mentor avatar", () => {
    const mentors = makeMockMentors(2);
    render(
      <MentorQuickViewProvider>
        <CourseCard course={mockCourse} batch={mockBatch} mentors={mentors} />
      </MentorQuickViewProvider>
    );

    const mentorBtn = screen.getByRole("button", {
      name: /view mentor profile: faculty member 1, lead specialist 1/i,
    });
    fireEvent.click(mentorBtn);

    expect(screen.getByRole("dialog")).toBeDefined();
    expect(screen.getByText("Faculty Member 1")).toBeDefined();
  });

  it("contains single accessible link to course details", () => {
    render(<CourseCard course={mockCourse} batch={mockBatch} mentors={makeMockMentors(2)} />);

    const link = screen.getByRole("link", {
      name: /view data analytics & business intelligence details/i,
    });
    expect(link.getAttribute("href")).toBe("/courses/data-analytics");
  });
});

describe("CoursesSection", () => {
  it("shows real photo placeholders and rotates the editorial pair with the arrow control", () => {
    vi.useFakeTimers();
    const mto = { ...mockCourse, id: "mto-readiness", title: "MTO Readiness Program" };
    const irgp = { ...mockCourse, id: "irgp", title: "Industry Readiness Graduate Program" };
    const { container } = render(
      <CoursesSection
        courses={[mto, irgp]}
        batches={[{ ...mockBatch, courseId: mto.id }]}
        mentors={makeMockMentors(5)}
      />
    );
    expect(container.querySelectorAll("[data-course-id] img[src]")).toHaveLength(2);
    expect(screen.getByText("Batch status")).toBeDefined();
    expect(screen.getByText("Program fee")).toBeDefined();
    const folio = container.querySelector('[data-lead="0"]') as HTMLElement;
    fireEvent.click(screen.getByRole("button", { name: "Next program" }));
    expect(folio.dataset.phase).toBe("close");
    act(() => vi.advanceTimersByTime(520));
    expect(folio.dataset.lead).toBe("1");
    expect(screen.getByRole("link", { name: /explore program/i }).getAttribute("href")).toBe(
      "/courses/mto-readiness"
    );
  });

  it("builds the flagship folios only on arrival, holds four seconds, and pauses on hover", () => {
    const observers: Observer[] = [];
    class Observer {
      target: Element | null = null;
      constructor(private callback: IntersectionObserverCallback) {
        observers.push(this);
      }
      observe(target: Element) {
        this.target = target;
      }
      disconnect() {}
      show(ratio: number) {
        this.callback(
          [{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver
        );
      }
    }
    vi.stubGlobal("IntersectionObserver", Observer);
    vi.useFakeTimers();
    const mto = { ...mockCourse, id: "mto-readiness", title: "MTO Readiness Program" };
    const irgp = { ...mockCourse, id: "irgp", title: "Industry Readiness Graduate Program" };
    const { container } = render(
      <CoursesSection
        courses={[mto, irgp]}
        batches={[{ ...mockBatch, courseId: mto.id }]}
        mentors={makeMockMentors(5)}
      />
    );
    const folio = container.querySelector('[data-lead="0"]') as HTMLElement;
    expect(folio.dataset.phase).toBe("waiting");
    act(() => observers.find((observer) => observer.target === folio)?.show(0.5));
    expect(folio.dataset.phase).toBe("build");
    act(() => vi.advanceTimersByTime(1750));
    expect(folio.dataset.phase).toBe("hold");
    fireEvent.mouseEnter(folio);
    act(() => vi.advanceTimersByTime(5000));
    expect(folio.dataset.phase).toBe("hold");
    fireEvent.mouseLeave(folio);
    act(() => vi.advanceTimersByTime(4000));
    expect(folio.dataset.phase).toBe("close");
    act(() => vi.advanceTimersByTime(520 + 680));
    expect(folio.dataset.lead).toBe("1");
  });

  it("keeps both flagship programs available on a reduced-motion phone", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const width = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { value: 390, configurable: true });
    try {
      const mto = { ...mockCourse, id: "mto-readiness", title: "MTO Readiness Program" };
      const irgp = { ...mockCourse, id: "irgp", title: "Industry Readiness Graduate Program" };
      const { container } = render(
        <CoursesSection courses={[mto, irgp]} batches={[{ ...mockBatch, courseId: mto.id }]} />
      );
      const cards = container.querySelectorAll("[data-course-id]");
      expect(cards).toHaveLength(2);
      expect(cards[0].hasAttribute("inert")).toBe(false);
      expect(cards[1].hasAttribute("inert")).toBe(false);
    } finally {
      Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
    }
  });
  it("renders aligned section header, open batch summary badge, and course grid", () => {
    const mentors = makeMockMentors(3);
    const { rerender } = render(
      <CoursesSection courses={[mockCourse]} batches={[mockBatch]} mentors={mentors} />
    );

    expect(screen.getByRole("heading", { level: 2, name: /courses & programs/i })).toBeDefined();
    expect(screen.getByText("1 Batch · Upcoming")).toBeDefined();
    expect(screen.getByText("Data Analytics & Business Intelligence")).toBeDefined();

    rerender(
      <CoursesSection
        courses={[{ ...mockCourse, venue: "Online" }]}
        batches={[{ ...mockBatch, venue: "Online" }]}
        mentors={mentors}
      />
    );
    expect(screen.getByText("1 Batch · Upcoming")).toBeDefined();
  });

  it("renders clean empty state when no courses qualify", () => {
    render(<CoursesSection courses={[]} batches={[]} mentors={[]} />);

    expect(screen.getByText("No batches currently open for enrollment.")).toBeDefined();
  });
});
