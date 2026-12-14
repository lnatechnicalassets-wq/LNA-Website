import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import type { FaqItem, Review } from "@/lib/content";
import { MtoAssessment } from "./mto-assessment";
import { MtoSuccessStories } from "./mto-success-stories";
import { MtoFeeSection } from "./mto-fee-section";
import { MtoFaqSection } from "./mto-faq-section";
import { MtoEnrollBand } from "./mto-enroll-band";
import { CourseProgramGlance } from "./course-program-glance";

const verifiedProvenance = {
  class: "A" as const,
  verified: true,
  source: "Verified test fixture",
  verifiedBy: "QA",
  verifiedOn: "2026-12-13",
};

const unverifiedProvenance = {
  class: "B" as const,
  verified: false,
  source: "Placeholder test fixture",
  verifiedBy: null,
  verifiedOn: null,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("MTO remaining sections", () => {
  it("renders Assessment & Certificate with numbered stages and confirmed outcomes", () => {
    render(<MtoAssessment />);
    const section = screen.getByTestId("mto-assessment");
    expect(within(section).getByRole("heading", { level: 2 })).toBeDefined();
    expect(within(section).getByText("01")).toBeDefined();
    expect(within(section).getByText("04")).toBeDefined();
    expect(within(section).getByText("Certificate of completion")).toBeDefined();
    expect(within(section).getByText("Proposed completion criteria")).toBeDefined();
  });

  it("hides Student Success Stories when no verified non-placeholder stories exist", () => {
    const placeholderStories: Review[] = [
      {
        id: "rev-1",
        quote: "Great program for graduates preparing for MTO roles.",
        author: "Sample Graduate",
        designation: "MTO",
        company: "Sample Corp",
        batch: "Batch 1",
        order: 1,
        isPlaceholder: true,
        provenance: unverifiedProvenance,
      },
    ];
    const { container } = render(<MtoSuccessStories stories={placeholderStories} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders featured and list stories when verified stories with portraits are provided", () => {
    const verifiedStories: Review[] = [
      {
        id: "rev-a",
        quote: "The mock assessment center helped me structure my case answers clearly.",
        author: "Ayesha Rahman",
        designation: "Management Trainee",
        company: "Acme Bangladesh",
        batch: "Batch 01",
        portraitSrc: "/images/mentors/syed.png",
        order: 1,
        isPlaceholder: false,
        published: true,
        provenance: verifiedProvenance,
      },
      {
        id: "rev-b",
        quote: "Direct mentor feedback on my CV and interview delivery made the difference.",
        author: "Tariq Hasan",
        designation: "Analyst",
        company: "Delta Ltd",
        batch: "Batch 01",
        portraitSrc: "/images/mentors/hasib.png",
        order: 2,
        isPlaceholder: false,
        published: true,
        provenance: verifiedProvenance,
      },
    ];
    render(<MtoSuccessStories stories={verifiedStories} />);
    const section = screen.getByTestId("mto-success-stories");
    expect(within(section).getByText("Ayesha Rahman")).toBeDefined();
    expect(within(section).getByText("Tariq Hasan")).toBeDefined();
  });

  it("renders Course Fee & Enrollment with authoritative fee, discount, and #course-enroll link", () => {
    render(
      <MtoFeeSection
        fee="BDT 6,000"
        originalFee="BDT 7,500"
        hasDiscount
        hasBatchFee
        isFreeBatch={false}
        batchName="MTO Batch 1"
        batchNumber={1}
        multipleBatches={false}
        statusLabel="Open for Enrollment"
        canEnroll
        schedule="16 Sessions (1.5h each)"
        venue="Designated Executive Venue, Dhaka"
        remainingSeats={12}
        hasCapacity
      />
    );
    const section = screen.getByTestId("mto-fee-section");
    expect(within(section).getByTestId("mto-fee-payable").textContent).toBe("BDT 6,000");
    expect(within(section).getByText("BDT 7,500")).toBeDefined();
    expect(within(section).getByText("12 seats remaining")).toBeDefined();
    const link = within(section).getByRole("link", { name: /Proceed to enrollment/i });
    expect(link.getAttribute("href")).toBe("#course-enroll");
  });

  it("renders FAQ accordion only for MTO-specific verified FAQs and hides when empty or general-only", () => {
    const generalOnly: FaqItem[] = [
      {
        id: "faq-general",
        question: "What is Lead Nation Academy (LNA)?",
        answer: "Lead Nation Academy is a Bangladesh-based skills development platform.",
        category: "about",
        icon: "book",
        order: 1,
        published: true,
        provenance: verifiedProvenance,
      },
    ];
    const empty = render(<MtoFaqSection faqs={generalOnly} />);
    expect(empty.container.firstChild).toBeNull();
    cleanup();

    const faqs: FaqItem[] = [
      {
        id: "faq-1",
        courseId: "mto-readiness",
        question: "Who can join the MTO Readiness Program?",
        answer: "Final-year undergraduate students and recent graduates from any discipline.",
        category: "eligibility",
        icon: "users",
        order: 1,
        published: true,
        provenance: verifiedProvenance,
      },
      {
        id: "faq-2",
        courseId: "mto-readiness",
        question: "Where are the MTO sessions conducted?",
        answer: "All sessions are delivered offline face-to-face in Dhaka.",
        category: "venue",
        icon: "map-pin",
        order: 2,
        published: true,
        provenance: verifiedProvenance,
      },
    ];
    render(<MtoFaqSection faqs={faqs} />);
    const firstBtn = screen.getByRole("button", { name: /Who can join the MTO Readiness Program\?/i });
    const secondBtn = screen.getByRole("button", { name: /Where are the MTO sessions conducted\?/i });
    expect(firstBtn.getAttribute("aria-expanded")).toBe("true");
    expect(secondBtn.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(secondBtn);
    expect(firstBtn.getAttribute("aria-expanded")).toBe("false");
    expect(secondBtn.getAttribute("aria-expanded")).toBe("true");
  });

  it("renders Enroll Now band with gated link when open and status notice when unavailable", () => {
    render(
      <MtoEnrollBand
        canEnroll
        enrollmentHref="/enroll?course=mto-readiness&batch=batch-1"
        enrollmentLabel="Confirm your seat today"
        unavailableTitle="Batch Full"
        unavailableDescription="All seats are full."
        submissionEnabled
      />
    );
    const link = screen.getByRole("link", { name: /Confirm your seat today/i });
    expect(link.getAttribute("href")).toBe("/enroll?course=mto-readiness&batch=batch-1");
    cleanup();

    render(
      <MtoEnrollBand
        canEnroll={false}
        enrollmentHref="/enroll?course=mto-readiness&batch=batch-1"
        enrollmentLabel="Confirm your seat today"
        unavailableTitle="Online enrollment is coming soon"
        unavailableDescription="Hosted bKash Checkout activates once production gateway verification completes."
        submissionEnabled={false}
      />
    );
    expect(screen.queryByRole("link", { name: /Confirm your seat today/i })).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/Online enrollment is coming soon/i);
    expect(screen.getByRole("link", { name: /Check application status/i }).getAttribute("href")).toBe(
      "/status"
    );
  });


  it("tracks the clicked section after it lands below the sticky navigation", () => {
    render(
      <CourseProgramGlance
        mentorCount={5}
        fee="BDT 7,500"
        canEnroll={false}
        enrollmentHref="/enroll"
        enrollmentLabel="Enroll now"
      />
    );
    const nav = screen.getByTestId("course-sticky-nav");
    const mentors = document.createElement("section");
    mentors.id = "course-mentors";
    const curriculum = document.createElement("section");
    curriculum.id = "course-curriculum";
    document.body.append(mentors, curriculum);
    let mentorTop = 24;
    let curriculumTop = 1200;
    vi.spyOn(mentors, "getBoundingClientRect").mockImplementation(() => ({ top: mentorTop } as DOMRect));
    vi.spyOn(curriculum, "getBoundingClientRect").mockImplementation(() => ({ top: curriculumTop } as DOMRect));
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    try {
      const mentorTab = within(nav).getByRole("button", { name: "Mentors" });
      const curriculumTab = within(nav).getByRole("button", { name: "Curriculum" });
      fireEvent.click(mentorTab);
      fireEvent.scroll(window);
      expect(mentorTab.getAttribute("aria-current")).toBe("location");

      mentorTop = -500;
      curriculumTop = 24;
      fireEvent.click(curriculumTab);
      fireEvent.scroll(window);
      expect(curriculumTab.getAttribute("aria-current")).toBe("location");
    } finally {
      mentors.remove();
      curriculum.remove();
    }
  });
  it("shows the rendered Stories, Fee and FAQ sections in order, even with preview content", () => {
    render(
      <CourseProgramGlance
        mentorCount={5}
        fee="BDT 7,500"
        canEnroll={false}
        enrollmentHref="/enroll"
        enrollmentLabel="Enroll now"
      />
    );
    const nav = screen.getByTestId("course-sticky-nav");
    expect(within(nav).queryByRole("button", { name: /Who Should Join/i })).toBeNull();
    expect(within(nav).getByRole("button", { name: /^Stories$/i })).toBeDefined();
    expect(within(nav).getByRole("button", { name: /^FAQ$/i })).toBeDefined();
    expect(within(nav).getByRole("button", { name: /^Assessment$/i })).toBeDefined();
    expect(within(nav).getByRole("button", { name: /^Fee$/i })).toBeDefined();
    expect(within(nav).queryByRole("button", { name: /^Enroll$/i })).toBeNull();
    expect(within(nav).getAllByRole("button").slice(-3).map((button) => button.textContent)).toEqual(["Stories", "Fee", "FAQ"]);
  });

  it.each([
    { mentorCount: 0, description: "Industry mentors to be announced." },
    { mentorCount: 1, description: "Learn from 1 working professional across relevant roles and sectors." },
    { mentorCount: 3, description: "Learn from 3 working professionals across relevant roles and sectors." },
  ])("uses the real roster count ($mentorCount) in the four Glance benefits", ({ mentorCount, description }) => {
    render(
      <CourseProgramGlance
        mentorCount={mentorCount}
        fee="BDT 7,500"
        canEnroll={false}
        enrollmentHref="/enroll"
        enrollmentLabel="Enroll now"
      />
    );
    const glance = screen.getByRole("region", { name: "Practice for the work ahead." });
    const cards = within(glance).getAllByRole("listitem");
    expect(cards).toHaveLength(4);
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Guided sessions", "Industry insight", "Applied casework", "Career evidence",
    ]);
    expect(within(glance).getByText(description)).toBeDefined();
    expect(within(glance).queryByText(/5\+/)).toBeNull();
    const nav = screen.getByRole("navigation", { name: "On this course page" });
    expect(within(nav).getAllByRole("button")).toHaveLength(9);
    expect(within(nav).getByRole("button", { name: "Overview" }).getAttribute("aria-current")).toBe("location");
    expect(within(nav).getByRole("button", { name: "Fee" })).toBeDefined();
  });

  it("keeps the sticky action eligible-only and suppresses it at the final tuition action", () => {
    const hero = document.createElement("section");
    hero.dataset.testid = "course-overview-hero";
    const fee = document.createElement("strong");
    fee.dataset.testid = "course-payable-fee";
    hero.append(fee);
    document.body.append(hero);
    vi.spyOn(fee, "getBoundingClientRect").mockReturnValue({ bottom: -1 } as DOMRect);
    const props = {
      mentorCount: 5, fee: "BDT 7,500", canEnroll: true,
      enrollmentHref: "/enroll?course=mto-readiness&batch=batch-1", enrollmentLabel: "Enroll now",
    };
    const tuition = document.createElement("section");
    tuition.dataset.testid = "mto-tuition";
    const finalAction = document.createElement("a");
    tuition.append(finalAction);
    try {
      const first = render(<CourseProgramGlance {...props} />);
      expect(within(screen.getByTestId("course-sticky-action")).getByRole("link", { name: "Enroll now" }).getAttribute("href")).toBe(props.enrollmentHref);
      first.unmount();
      const closed = render(<CourseProgramGlance {...props} canEnroll={false} />);
      expect(within(screen.getByTestId("course-sticky-action")).queryByRole("link")).toBeNull();
      expect(screen.getByText("Enrollment unavailable")).toBeDefined();
      closed.unmount();
      document.body.append(tuition);
      vi.spyOn(finalAction, "getBoundingClientRect").mockReturnValue({ top: 0 } as DOMRect);
      render(<CourseProgramGlance {...props} />);
      expect(screen.queryByTestId("course-sticky-action")).toBeNull();
    } finally {
      hero.remove();
      tuition.remove();
    }
  });

});
