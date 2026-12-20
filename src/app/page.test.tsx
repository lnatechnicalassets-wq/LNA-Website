import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import HomePage from "./page";
import { getPublicMentors } from "@/server/catalog/mentors";
import { getPublicPartners } from "@/server/catalog/partners";
import { getPublicCatalogFromSupabase } from "@/server/enrollment/service";
import { hasConfiguredSupabaseServerEnv } from "@/server/supabase/clients";

vi.mock("@/components/public/public-loading-controller", () => ({
  usePublicLoading: () => ({ start: () => () => {} }),
}));

vi.mock("@/server/catalog/visibility", () => ({
  getArchivedCatalogSlugs: async () => ({ courses: new Set(), batches: new Set() }),
}));
vi.mock("@/server/catalog/mentors", async () => {
  const { getHomeRepository } = await import("@/lib/content");
  return { getPublicMentors: vi.fn(() => getHomeRepository().getMentors()) };
});
vi.mock("@/server/catalog/partners", async () => {
  const { getHomeRepository } = await import("@/lib/content");
  return { getPublicPartners: vi.fn(() => getHomeRepository().getPartners()) };
});
vi.mock("@/server/enrollment/service", () => ({
  getPublicCatalogFromSupabase: vi.fn(async () => ({ courses: [], batches: [] })),
}));
vi.mock("@/server/supabase/clients", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/supabase/clients")>()),
  hasConfiguredSupabaseServerEnv: vi.fn(() => false),
}));

describe("HomePage - Phase 4 Approved Architecture", () => {
  it("renders the requested Mentors section before the catalog resolves", async () => {
    const { promise, resolve } =
      Promise.withResolvers<Awaited<ReturnType<typeof getPublicCatalogFromSupabase>>>();
    vi.mocked(hasConfiguredSupabaseServerEnv).mockReturnValueOnce(true);
    vi.mocked(getPublicCatalogFromSupabase).mockReturnValueOnce(promise);

    const page = await HomePage({ searchParams: Promise.resolve({ section: "mentors" }) });
    await act(async () => {
      render(page);
    });
    expect(screen.getByRole("heading", { name: /Mentors Who Guide Your Journey/i })).toBeDefined();
    expect(screen.queryByRole("heading", { name: /Courses & Programs/i })).toBeNull();

    await act(async () => {
      resolve({ courses: [], batches: [] });
    });
  });

  it("renders the primary homepage sections in correct sequence", async () => {
    const Component = await HomePage();
    await act(async () => {
      render(Component);
    });

    expect(screen.getByRole("region", { name: /MTO Readiness/i })).toBeDefined();

    // 2. Partners Strip
    const partnersSection = await screen.findByLabelText(/Our Partners/i);
    expect(partnersSection).toBeDefined();

    // 3. Courses Section
    const coursesHeading = screen.getByRole("heading", {
      level: 2,
      name: /Courses & Programs/i,
    });
    expect(coursesHeading).toBeDefined();

    // 4. Mentors Section (Approved Section 4: Mentors)
    const mentorsHeading = screen.getByRole("heading", {
      level: 2,
      name: /Mentors Who Guide Your Journey/i,
    });
    expect(mentorsHeading).toBeDefined();

    // Events Section removed from homepage rendering per owner instruction
    expect(
      screen.queryByRole("heading", {
        level: 2,
        name: /Executive Masterclasses & Roundtables/i,
      })
    ).toBeNull();

    // 5. Learner Reviews (Approved Section 5: Real Learning Real Impact)
    const reviewsHeading = screen.getByRole("heading", {
      level: 2,
      name: /Real Learning/i,
    });
    expect(reviewsHeading).toBeDefined();

    expect(screen.getByRole("heading", { name: /Internship Opportunities/i })).toBeDefined();

    // 7. Contact Us Section (Approved Section 7: Get in Touch)
    const contactHeading = screen.getByRole("heading", {
      level: 2,
      name: /Get in Touch/i,
    });
    expect(contactHeading).toBeDefined();
  }, 15000);

  it("renders the campaign and links while all live homepage data is still pending", async () => {
    const catalog =
      Promise.withResolvers<Awaited<ReturnType<typeof getPublicCatalogFromSupabase>>>();
    const mentors = Promise.withResolvers<Awaited<ReturnType<typeof getPublicMentors>>>();
    const partners = Promise.withResolvers<Awaited<ReturnType<typeof getPublicPartners>>>();
    vi.mocked(hasConfiguredSupabaseServerEnv).mockReturnValueOnce(true);
    vi.mocked(getPublicCatalogFromSupabase).mockReturnValueOnce(catalog.promise);
    vi.mocked(getPublicMentors).mockReturnValueOnce(mentors.promise);
    vi.mocked(getPublicPartners).mockReturnValueOnce(partners.promise);

    const component = await HomePage();
    await act(async () => {
      render(component);
    });

    const hero = within(screen.getByRole("region", { name: "MTO Readiness Program" }));
    expect(hero.getByRole("heading", { level: 1 }).textContent).toBe(
      "Three MTO selection rounds. Train for all three."
    );
    const visits = hero.getByText("2 Industry visits");
    expect(hero.queryAllByText("2 Industry visits")).toHaveLength(1);
    expect(
      visits.compareDocumentPosition(hero.getByRole("link", { name: "Enroll Now" })) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(hero.getByRole("link", { name: "See curriculum" }).getAttribute("href")).toBe(
      "/courses/mto-readiness?tab=curriculum#course-tabs"
    );
    expect(hero.getByRole("link", { name: "Enroll Now" }).getAttribute("href")).toBe(
      "/enroll?course=mto-readiness"
    );
    expect(hero.getByRole("heading", { name: "Mohammad Salekeen Ibrahim" })).toBeDefined();
    expect(screen.queryByRole("heading", { name: /Courses & Programs/i })).toBeNull();
    expect(screen.queryByRole("heading", { name: /Mentors Who Guide Your Journey/i })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Our Partners" })).toBeNull();
    await act(async () => {
      catalog.resolve({ courses: [], batches: [] });
      mentors.resolve([]);
      partners.resolve([]);
    });
  });

  it("keeps the directory link outside the portrait card and supports swipe on mobile", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 899px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      const page = await HomePage();
      await act(async () => render(page));
      const hero = within(screen.getByRole("region", { name: "MTO Readiness Program" }));
      expect(hero.getByRole("link", { name: "Meet all mentors" }).getAttribute("href")).toBe(
        "#mentors"
      );
      const portraitStage = hero.getByRole("group", { name: "Program mentors" });
      expect(
        hero.getByRole("link", { name: "Enroll Now" }).compareDocumentPosition(portraitStage) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
      expect(portraitStage.contains(hero.getByRole("link", { name: "Meet all mentors" }))).toBe(
        false
      );
      expect(portraitStage.getAttribute("aria-roledescription")).toBe("carousel");
      expect(hero.queryByRole("button", { name: "Next mentor" })).toBeNull();
      expect(hero.queryByRole("button", { name: "Pause mentor rotation" })).toBeNull();
      const firstButton = hero.getByRole("button", {
        name: "Show mentor Mohammad Salekeen Ibrahim",
        hidden: true,
      });
      const progress = firstButton.querySelector("[data-running]");
      expect(progress?.getAttribute("data-running")).toBe("false");
      fireEvent.animationEnd(progress!);
      expect(hero.getByRole("heading", { name: "Mohammad Salekeen Ibrahim" })).toBeDefined();
      await act(async () =>
        fireEvent.load(portraitStage.querySelector('img[src$="/salekeen.webp"]')!)
      );
      fireEvent.touchStart(portraitStage, { touches: [{ clientX: 220, clientY: 120 }] });
      fireEvent.touchEnd(portraitStage, { changedTouches: [{ clientX: 100, clientY: 120 }] });
      expect(portraitStage.querySelector('img[src$="/syed.webp"]')).not.toBeNull();
      await act(async () => fireEvent.load(portraitStage.querySelector('img[src$="/syed.webp"]')!));
      expect(hero.getByRole("heading", { name: "Syed Himyanuddin Ahmed" })).toBeDefined();
      expect(
        portraitStage.querySelector('img[src$="/syed.webp"]')?.closest('[data-entered="true"]')
      ).not.toBeNull();
      expect(portraitStage.querySelector('[data-wide="true"]')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("waits 3.5 seconds after a loaded mobile portrait and pauses while touched", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 899px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      const page = await HomePage();
      await act(async () => render(page));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 30)));
      const hero = within(screen.getByRole("region", { name: "MTO Readiness Program" }));
      const portraitStage = hero.getByRole("group", { name: "Program mentors" });
      vi.useFakeTimers();
      await act(async () =>
        fireEvent.load(portraitStage.querySelector('img[src$="/salekeen.webp"]')!)
      );
      expect(portraitStage.querySelector('[data-wide="true"]')).not.toBeNull();
      await act(async () => vi.advanceTimersByTime(2000));
      fireEvent.touchStart(portraitStage, { touches: [{ clientX: 120, clientY: 120 }] });
      await act(async () => vi.advanceTimersByTime(3500));
      expect(portraitStage.querySelector('img[src$="/syed.webp"]')).toBeNull();
      fireEvent.touchEnd(portraitStage, {
        changedTouches: [{ clientX: 120, clientY: 260 }],
      });
      await act(async () => vi.advanceTimersByTime(3499));
      expect(portraitStage.querySelector('img[src$="/syed.webp"]')).toBeNull();
      await act(async () => vi.advanceTimersByTime(1));
      expect(portraitStage.querySelector('img[src$="/syed.webp"]')).not.toBeNull();
      await act(async () => fireEvent.load(portraitStage.querySelector('img[src$="/syed.webp"]')!));
      expect(hero.getByRole("heading", { name: "Syed Himyanuddin Ahmed" })).toBeDefined();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("keeps reduced-motion mobile mentors manual", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 899px)" || query === "(prefers-reduced-motion: reduce)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      const page = await HomePage();
      await act(async () => render(page));
      const hero = within(screen.getByRole("region", { name: "MTO Readiness Program" }));
      const portraitStage = hero.getByRole("group", { name: "Program mentors" });
      vi.useFakeTimers();
      await act(async () =>
        fireEvent.load(portraitStage.querySelector('img[src$="/salekeen.webp"]')!)
      );
      await act(async () => vi.advanceTimersByTime(14000));
      expect(portraitStage.querySelector('img[src$="/syed.webp"]')).toBeNull();
      expect(hero.queryByRole("button", { name: "Pause mentor rotation" })).toBeNull();
      fireEvent.touchStart(portraitStage, { touches: [{ clientX: 220, clientY: 120 }] });
      fireEvent.touchEnd(portraitStage, { changedTouches: [{ clientX: 100, clientY: 120 }] });
      expect(portraitStage.querySelector('img[src$="/syed.webp"]')).not.toBeNull();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("prioritizes the first portrait and changes mentor after the selected portrait loads", async () => {
    const component = await HomePage();
    await act(async () => {
      render(component);
    });

    const region = screen.getByRole("region", { name: "MTO Readiness Program" });
    const hero = within(region);
    expect(screen.queryByRole("navigation", { name: "Mentor carousel preview" })).toBeNull();
    const first = region.querySelector('img[src$="/salekeen.webp"]');
    expect(first?.getAttribute("fetchpriority")).toBe("high");
    expect(region.querySelector('img[src$="/syed.webp"]')).toBeNull();
    await act(async () => fireEvent.load(first!));

    const button = hero.getByRole("button", { name: "Show mentor Syed Himyanuddin Ahmed" });
    fireEvent.click(button);
    const next = region.querySelector('img[src$="/syed.webp"]');
    expect(next).not.toBeNull();
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.querySelectorAll("[data-lna-loading-art]")).toHaveLength(1);
    expect(hero.getByRole("heading", { name: "Mohammad Salekeen Ibrahim" })).toBeDefined();
    expect(first?.getAttribute("data-active")).toBe("true");
    await act(async () => fireEvent.load(next!));
    expect(button.getAttribute("aria-busy")).toBeNull();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(first?.getAttribute("data-active")).toBe("false");
    expect(hero.getByRole("heading", { name: "Syed Himyanuddin Ahmed" })).toBeDefined();
    expect(hero.getByText("Adam Smith International (ASI)")).toBeDefined();
    expect(
      region.querySelector('img[src="/images/mto-campaign/adam-smith-international.webp"]')
    ).not.toBeNull();
    expect(region.querySelector('img[src="/images/partners/nagad.png"]')).toBeNull();
  });

  it("shows mentor thumbnails without a pause button and pauses on hover or keyboard focus", async () => {
    const page = await HomePage();
    await act(async () => {
      render(page);
    });

    const hero = within(screen.getByRole("region", { name: "MTO Readiness Program" }));
    const portraitStage = hero.getByRole("group", { name: "Program mentors" });
    expect(hero.queryByRole("button", { name: /pause|play/i })).toBeNull();
    expect(hero.getAllByRole("button", { name: /^show mentor/i })).toHaveLength(5);

    const firstPortrait = portraitStage.querySelector('img[src$="/salekeen.webp"]');
    await act(async () => fireEvent.load(firstPortrait!));

    const getRunning = () =>
      portraitStage.querySelector("[data-running]")?.getAttribute("data-running");
    expect(getRunning()).toBe("true");

    fireEvent.mouseEnter(portraitStage);
    expect(getRunning()).toBe("false");
    fireEvent.mouseLeave(portraitStage);
    expect(getRunning()).toBe("true");

    const thumb = hero.getByRole("button", { name: "Show mentor Syed Himyanuddin Ahmed" });
    vi.spyOn(thumb, "matches").mockImplementation((sel) => sel === ":focus-visible");
    fireEvent.focus(thumb);
    expect(getRunning()).toBe("false");
    fireEvent.blur(thumb);
    expect(getRunning()).toBe("true");
  });

  it("keeps MTO and IRGP in the course catalog", async () => {
    const Component = await HomePage();
    await act(async () => {
      render(Component);
    });
    expect(screen.getByRole("heading", { name: "MTO Readiness Program" })).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "Industry Readiness Graduate Program" })
    ).toBeDefined();
  });

  it("keeps the IRGP case study while withholding unverified learner testimonials", async () => {
    const Component = await HomePage();
    await act(async () => {
      render(Component);
    });

    expect(screen.getByLabelText(/IRGP Program Photo Gallery/i)).toBeDefined();
    expect(screen.queryByText(/Farzana Yasmin/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Next testimonial$/i })).toBeNull();
  });
});
