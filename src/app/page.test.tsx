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
    const partnersSection = await screen.findByLabelText(/Corporate Sector Alignments/i);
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
    expect(hero.getByRole("link", { name: "See curriculum" }).getAttribute("href")).toBe(
      "/courses/mto-readiness"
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

  it("shows mentor thumbnails without a rotation control", async () => {
    const page = await HomePage();
    await act(async () => {
      render(page);
    });

    expect(screen.queryByRole("navigation", { name: "Mentor carousel preview" })).toBeNull();
    const hero = within(screen.getByRole("region", { name: "MTO Readiness Program" }));
    expect(hero.queryByRole("button", { name: /stop rotation|start rotation/i })).toBeNull();
    expect(hero.getAllByRole("button", { name: /^show mentor/i })).toHaveLength(5);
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

  it("renders learner testimonials with accessible navigation controls", async () => {
    const Component = await HomePage();
    await act(async () => {
      render(Component);
    });

    // Manual navigation buttons present
    const prevTestimonial = screen.getByRole("button", {
      name: /^Previous testimonial$/i,
    });
    const nextTestimonial = screen.getByRole("button", {
      name: /^Next testimonial$/i,
    });
    expect(prevTestimonial).toBeDefined();
    expect(nextTestimonial).toBeDefined();

    // Check attribution of active review
    expect(screen.getAllByText(/Farzana Yasmin/i).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(/Industry Readiness Graduate Program/i).length
    ).toBeGreaterThanOrEqual(1);
  });
});
