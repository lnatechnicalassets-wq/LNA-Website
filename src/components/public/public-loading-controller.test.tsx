import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicLoadingProvider, usePublicLoading } from "./public-loading-controller";

let pathname: string | null = "/enroll";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

let controller: ReturnType<typeof usePublicLoading>;
function Probe() {
  controller = usePublicLoading();
  return null;
}
function tree() {
  return (
    <PublicLoadingProvider message="Loading page" slowMessage="Still processing">
      <Probe />
    </PublicLoadingProvider>
  );
}

describe("PublicLoadingProvider", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    pathname = "/enroll";
  });

  it("keeps loading until all operations finish; release is idempotent", async () => {
    render(tree());
    let first!: () => void;
    let second!: () => void;
    act(() => {
      first = controller.start("First");
      second = controller.start("Second");
    });
    expect(screen.queryByRole("status")).toBeNull();
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Second"));
    act(() => { second(); second(); });
    expect(screen.getByRole("status").textContent).toContain("First");
    act(() => first());
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("does not flash for an operation completed before the reveal delay", () => {
    render(tree());
    act(() => { controller.start()(); });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps one Rising Crest notice through a slow public request", () => {
    vi.useFakeTimers();
    const { container } = render(tree());
    let finish!: () => void;

    act(() => { finish = controller.start("Checking payment"); });
    act(() => vi.advanceTimersByTime(180));
    expect(screen.getByRole("status").textContent).toContain("Checking payment");
    expect(container.querySelectorAll("[data-lna-loading-art] img")).toHaveLength(1);
    expect(container.querySelector("[inert]")).not.toBeNull();

    act(() => vi.advanceTimersByTime(7820));
    expect(screen.getByRole("status").textContent).toContain("Still processing");
    act(() => finish());
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.querySelector("[inert]")).toBeNull();
  });

  it("returns the result and releases on success", async () => {
    render(tree());
    await act(async () => {
      expect(await controller.run(async () => 42)).toBe(42);
    });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("releases on rejection without swallowing the error", async () => {
    render(tree());
    const error = new Error("failed");
    await act(async () => {
      await expect(controller.run(async () => { throw error; })).rejects.toBe(error);
    });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("does not show branded loading in admin and clears abandoned public operations", async () => {
    const { rerender } = render(tree());
    let finish!: () => void;
    act(() => { finish = controller.start(); });
    await waitFor(() => expect(screen.getByRole("status")).toBeDefined());
    pathname = "/admin/login";
    rerender(tree());
    act(() => { controller.start(); });
    expect(screen.queryByRole("status")).toBeNull();
    pathname = "/enroll";
    rerender(tree());
    act(() => finish());
    expect(screen.queryByRole("status")).toBeNull();
  });
});
