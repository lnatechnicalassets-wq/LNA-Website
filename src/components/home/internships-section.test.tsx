// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getHomeRepository } from "@/lib/content";
import { InternshipsSection } from "./internships-section";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setRailWidth(width: number) {
  const viewport = document.querySelector("[class*='viewport']") as HTMLDivElement;
  Object.defineProperty(viewport, "clientWidth", { value: width, configurable: true });
  fireEvent(window, new Event("resize"));
}

function visibleCardIds() {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      "[aria-roledescription='carousel'] li:not([aria-hidden='true']) [data-internship-id]"
    )
  ).map((card) => card.dataset.internshipId);
}

function finishStep() {
  act(() => vi.advanceTimersByTime(1400));
}

describe("InternshipsSection", () => {
  it("shows full cards according to available width and uses real partner logos", async () => {
    const internships = await getHomeRepository().getInternships();
    render(<InternshipsSection internships={internships} />);
    setRailWidth(1200);
    expect(screen.getAllByRole("button", { name: /^View details/i })).toHaveLength(2);
    expect(screen.getByRole("img", { name: "Chaldal" }).getAttribute("src")).toContain(
      "chaldal.png"
    );
    expect(visibleCardIds()).toEqual(internships.slice(0, 2).map((item) => item.id));
    expect(screen.queryByText(/^0[1-5]$/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Pause automatic slides" })).toBeNull();
    expect(
      screen.getByRole("group", { name: "Jump to an internship" }).querySelectorAll("button")
    ).toHaveLength(2);
    setRailWidth(600);
    expect(screen.getAllByRole("button", { name: /^View details/i })).toHaveLength(1);
    setRailWidth(1850);
    expect(screen.getAllByRole("button", { name: /^View details/i })).toHaveLength(3);
  });

  it("wraps forward and backward without a terminal disabled control", async () => {
    const internships = await getHomeRepository().getInternships();
    vi.useFakeTimers();
    render(<InternshipsSection internships={internships} />);
    setRailWidth(1200);
    const next = screen.getByRole("button", { name: "Next opportunities" });
    const previous = screen.getByRole("button", { name: "Previous opportunities" });
    for (let index = 0; index < 4; index++) {
      fireEvent.click(next);
      finishStep();
    }
    expect(visibleCardIds()).toEqual([internships[4].id, internships[0].id]);
    expect(screen.getAllByRole("button", { name: /^View details/i })).toHaveLength(2);
    fireEvent.click(next);
    finishStep();
    expect(visibleCardIds()).toEqual([internships[0].id, internships[1].id]);
    fireEvent.click(previous);
    finishStep();
    expect(visibleCardIds()).toEqual([internships[4].id, internships[0].id]);
  });

  it("advances every four seconds, pauses on hover, and accepts arrow keys", async () => {
    const internships = await getHomeRepository().getInternships();
    vi.useFakeTimers();
    render(<InternshipsSection internships={internships} />);
    setRailWidth(1200);
    const carousel = document.querySelector("[aria-roledescription='carousel']") as HTMLElement;
    act(() => vi.advanceTimersByTime(4000));
    finishStep();
    expect(visibleCardIds()).toEqual([internships[1].id, internships[2].id]);
    fireEvent.mouseEnter(carousel);
    act(() => vi.advanceTimersByTime(9000));
    expect(visibleCardIds()).toEqual([internships[1].id, internships[2].id]);
    fireEvent.keyDown(carousel, { key: "ArrowLeft" });
    finishStep();
    expect(visibleCardIds()).toEqual([internships[0].id, internships[1].id]);
    fireEvent.mouseLeave(carousel);
    act(() => vi.advanceTimersByTime(4000));
    finishStep();
    expect(visibleCardIds()).toEqual([internships[1].id, internships[2].id]);
  });

  it("waits until the cards are visible before revealing or starting the carousel", async () => {
    const observers: Array<{
      target: Element | null;
      emit: (ratio: number) => void;
    }> = [];
    class MockIntersectionObserver {
      target: Element | null = null;
      constructor(private callback: IntersectionObserverCallback) {
        observers.push(this);
      }
      observe(target: Element) {
        this.target = target;
      }
      disconnect() {}
      emit(ratio: number) {
        this.callback(
          [{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver
        );
      }
    }
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    const internships = await getHomeRepository().getInternships();
    vi.useFakeTimers();
    render(<InternshipsSection internships={internships} />);
    setRailWidth(1200);
    const viewport = document.querySelector("[class*='viewport']");
    const cardObserver = observers.find((observer) => observer.target === viewport);
    expect(cardObserver).toBeDefined();

    act(() => cardObserver?.emit(0.2));
    act(() => vi.advanceTimersByTime(5000));
    expect(visibleCardIds()).toEqual(internships.slice(0, 2).map((item) => item.id));
    expect(viewport?.querySelector("li:not([aria-hidden='true']) [data-phase='enter']")).toBeNull();

    act(() => cardObserver?.emit(0.55));
    expect(viewport?.querySelector("li:not([aria-hidden='true']) [data-phase='enter']")).not.toBeNull();
    act(() => vi.advanceTimersByTime(4000));
    finishStep();
    expect(visibleCardIds()).toEqual([internships[1].id, internships[2].id]);

    act(() => cardObserver?.emit(0.2));
    act(() => vi.advanceTimersByTime(9000));
    expect(visibleCardIds()).toEqual([internships[1].id, internships[2].id]);
  });

  it("opens a visible listing and keeps modal navigation", async () => {
    const internships = await getHomeRepository().getInternships();
    render(<InternshipsSection internships={internships} />);
    setRailWidth(600);
    fireEvent.click(screen.getByRole("button", { name: /View details.*Chaldal/i }));
    expect(screen.getByRole("dialog")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Next internship opportunity" }));
    expect(screen.getByText("2 / " + internships.length)).toBeDefined();
  });
});
