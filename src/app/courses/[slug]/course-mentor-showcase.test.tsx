import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ImageProps } from "next/image";
import type { Mentor } from "@/lib/content";
import { getHomeRepository } from "@/lib/content";
import { getCourseMentorRoster } from "@/lib/mentors";
import { CourseMentorShowcase } from "./course-mentor-showcase";

vi.mock("next/image", () => ({
  default: ({ fill: _fill, unoptimized: _unoptimized, src, alt, ...props }: ImageProps) => (
    <img
      {...props}
      src={typeof src === "string" ? src : "src" in src ? src.src : src.default.src}
      alt={alt}
    />
  ),
}));

const mentors = getCourseMentorRoster(await getHomeRepository().getMentors(), "mto-readiness");
const featured = mentors.find((mentor) => mentor.id === "mentor-anubhab-rahman")!;
const roster = [featured, ...mentors.filter((mentor) => mentor.id !== featured.id)];
const originalMatchMedia = window.matchMedia;

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.defineProperty(window, "matchMedia", { configurable: true, value: originalMatchMedia });
});

function card() {
  return screen.getByTestId("course-mentor-card");
}
function advance() {
  act(() => vi.advanceTimersByTime(3001));
}

describe("MTO Section 03 reference carousel", () => {
  it("renders the reference heading, one real card and every distinct mentor selector", () => {
    render(<CourseMentorShowcase mentors={[...mentors, mentors[0]]} />);
    expect(screen.getByRole("heading", { level: 2, name: "Meet the mentors" })).toBeDefined();
    expect(screen.getAllByTestId("course-mentor-card")).toHaveLength(1);
    expect(card().getAttribute("aria-label")).toBe(featured.name);
    expect(within(card()).getByRole("heading", { level: 3, name: featured.name })).toBeDefined();
    expect(
      within(screen.getByRole("group", { name: "Select a mentor" })).getAllByRole("button")
    ).toHaveLength(mentors.length);
    expect(within(card()).getByText(featured.organization)).toBeDefined();
    const image = card().querySelector("[data-portrait-framing] img")!;
    expect(image.getAttribute("width")).toBe("1066");
    expect(image.getAttribute("height")).toBe("1074");
  });

  it("navigates in both directions, wraps, and announces manual selection", () => {
    render(<CourseMentorShowcase mentors={roster} />);
    fireEvent.click(screen.getByRole("button", { name: "Next mentor" }));
    expect(card().getAttribute("aria-label")).toBe(roster[1].name);
    expect(screen.getByRole("status").textContent).toBe(`${roster[1].name} selected`);
    fireEvent.click(screen.getByRole("button", { name: "Previous mentor" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous mentor" }));
    expect(card().getAttribute("aria-label")).toBe(roster.at(-1)!.name);
    fireEvent.click(screen.getByRole("button", { name: `Show ${featured.name}` }));
    expect(card().getAttribute("aria-label")).toBe(featured.name);
  });

  it("retains rotation and explicit pause/resume", () => {
    render(<CourseMentorShowcase mentors={roster} />);
    advance();
    expect(card().getAttribute("aria-label")).toBe(roster[1].name);
    fireEvent.click(screen.getByRole("button", { name: "Pause mentor rotation" }));
    advance();
    expect(card().getAttribute("aria-label")).toBe(roster[1].name);
    fireEvent.click(screen.getByRole("button", { name: "Resume mentor rotation" }));
    advance();
    expect(card().getAttribute("aria-label")).toBe(roster[2].name);
  });

  it("pauses while the directory is open, selects a mentor, and restores focus", () => {
    render(<CourseMentorShowcase mentors={roster} />);
    const trigger = screen.getByRole("button", { name: "All mentors" });
    fireEvent.click(trigger);
    advance();
    expect(card().getAttribute("aria-label")).toBe(featured.name);
    const directory = screen.getByRole("group", { name: "Choose a mentor" });
    fireEvent.click(within(directory).getByRole("button", { name: new RegExp(roster[2].name) }));
    expect(card().getAttribute("aria-label")).toBe(roster[2].name);
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Choose a mentor" })).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("pauses rotation while keyboard focus is inside the section", () => {
    render(<CourseMentorShowcase mentors={roster} />);
    const next = screen.getByRole("button", { name: "Next mentor" });
    fireEvent.keyDown(screen.getByTestId("course-mentor-showcase"), { key: "Tab" });
    fireEvent.focus(next);
    advance();
    expect(card().getAttribute("aria-label")).toBe(featured.name);
    fireEvent.blur(next, { relatedTarget: document.body });
    advance();
    expect(card().getAttribute("aria-label")).toBe(roster[1].name);
  });

  it("disables automatic rotation for reduced motion but retains manual controls", () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList);
    render(<CourseMentorShowcase mentors={roster} />);
    advance();
    expect(card().getAttribute("aria-label")).toBe(featured.name);
    expect(screen.queryByRole("button", { name: "Pause mentor rotation" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next mentor" }));
    expect(card().getAttribute("aria-label")).toBe(roster[1].name);
  });

  it("pauses in a background document and resumes when visible", () => {
    render(<CourseMentorShowcase mentors={roster} />);
    const visibility = vi.spyOn(document, "visibilityState", "get");
    visibility.mockReturnValue("hidden");
    fireEvent(document, new Event("visibilitychange"));
    advance();
    expect(card().getAttribute("aria-label")).toBe(featured.name);
    visibility.mockReturnValue("visible");
    fireEvent(document, new Event("visibilitychange"));
    advance();
    expect(card().getAttribute("aria-label")).toBe(roster[1].name);
  });

  it("handles zero and one mentor without unused arrows or automatic rotation", () => {
    const view = render(<CourseMentorShowcase mentors={[]} />);
    expect(screen.queryByTestId("course-mentor-showcase")).toBeNull();
    view.rerender(<CourseMentorShowcase mentors={[featured]} />);
    expect(card().getAttribute("aria-label")).toBe(featured.name);
    expect(screen.queryByRole("button", { name: "Next mentor" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Pause mentor rotation" })).toBeNull();
    advance();
    expect(card().getAttribute("aria-label")).toBe(featured.name);
  });

  it("keeps a valid selection when the live roster shrinks", () => {
    const view = render(<CourseMentorShowcase mentors={roster} />);
    fireEvent.click(screen.getByRole("button", { name: `Show ${roster.at(-1)!.name}` }));
    view.rerender(<CourseMentorShowcase mentors={[featured, roster[1]]} />);
    expect(screen.getAllByTestId("course-mentor-card")).toHaveLength(1);
    expect([featured.name, roster[1].name]).toContain(card().getAttribute("aria-label"));
  });

  it("contains unknown replacement photos and shows initials for missing or failed media", () => {
    const replacement: Mentor = { ...featured, portraitSrc: "/api/mentor-media/replacement.webp" };
    const view = render(<CourseMentorShowcase mentors={[replacement]} />);
    expect(card().querySelector("[data-portrait-framing]")).toBeNull();
    expect(card().querySelector("img")!.getAttribute("src")).toBe(replacement.portraitSrc);
    fireEvent.error(card().querySelector("img")!);
    expect(card().querySelectorAll("img")).toHaveLength(1); // Employer mark remains, not a broken portrait.
    expect(within(card()).getByText("AR")).toBeDefined();
    view.rerender(<CourseMentorShowcase mentors={[{ ...featured, portraitSrc: undefined }]} />);
    expect(within(card()).getByText("AR")).toBeDefined();
  });
});
