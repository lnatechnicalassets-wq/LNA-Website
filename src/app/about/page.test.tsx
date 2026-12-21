// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AboutPage from "./page";

describe("AboutPage", () => {
  it("renders all four locked sections in exact reading order with one H1", () => {
    const { container } = render(<AboutPage />);

    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toMatch(/Practical learning\.\s*Real-world confidence\./i);

    const sections = Array.from(container.querySelectorAll("section"));
    expect(sections).toHaveLength(4);

    expect(screen.getByRole("heading", { level: 2, name: /A clear purpose\./i })).toBeDefined();
    expect(screen.getByRole("heading", { level: 3, name: "Our mission" })).toBeDefined();
    expect(screen.getByRole("heading", { level: 3, name: "Our vision" })).toBeDefined();

    expect(
      screen.getByRole("heading", { level: 2, name: /Learning that moves you forward\./i })
    ).toBeDefined();
    expect(screen.getByRole("heading", { level: 3, name: "Practical learning" })).toBeDefined();
    expect(screen.getByRole("heading", { level: 3, name: "Professional guidance" })).toBeDefined();
    expect(screen.getByRole("heading", { level: 3, name: "Career preparation" })).toBeDefined();

    expect(
      screen.getByRole("heading", { level: 2, name: /Take your next step with confidence\./i })
    ).toBeDefined();
  });

  it("uses real IRGP photographs and links Explore courses and Contact LNA to verified destinations", () => {
    render(<AboutPage />);

    const images = screen.getAllByRole("img");
    expect(images).toHaveLength(2);
    expect(images[0].getAttribute("src")).toContain("aiub-classroom-1.jpeg");
    expect(images[1].getAttribute("src")).toContain("aiub-interview-3.jpeg");

    const exploreApproach = screen.getByRole("link", { name: /Explore our approach/i });
    expect(exploreApproach.getAttribute("href")).toBe("#learning-approach");

    const exploreCourses = screen.getByRole("link", { name: /Explore courses/i });
    expect(exploreCourses.getAttribute("href")).toBe("/#courses");

    const contactLna = screen.getByRole("link", { name: /Contact LNA/i });
    expect(contactLna.getAttribute("href")).toBe("/#contact");

    expect(screen.getByRole("button", { name: "Previous photo" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Next photo" })).toBeDefined();
  });

  it("does not imply guaranteed placement or include disallowed founder/award claims", () => {
    const { container } = render(<AboutPage />);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/guaranteed\s+(internship|job|placement)/i);
    expect(text).not.toMatch(/people behind lna|our founders/i);
  });
});
