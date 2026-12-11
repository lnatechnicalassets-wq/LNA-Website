import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { SiteHeader } from "./site-header";
import type { NavigationConfig, Organization } from "@/lib/content";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const mockNav: NavigationConfig = {
  provenance: {
    class: "B",
    verified: false,
    source: "Test navigation source",
    verifiedBy: null,
    verifiedOn: null,
  },
  header: {
    navItems: [
      { label: "Courses", href: "/courses" },
      { label: "About", href: "/about" },
      { label: "Status", href: "/status" },
    ],
    cta: { label: "Browse Courses", href: "/courses" },
  },
  footer: {
    columns: [],
    bottomNote: "Test footer note",
    demoNotice: "Test demo notice",
  },
};

const mockOrg: Organization = {
  name: "Lead Nation Academy",
  shortName: "LNA",
  domain: "lnabd.org",
  email: "info@lnabd.org",
  phone: "+880 1700-000000",
  address: {
    street: "Road 27",
    city: "Dhaka",
    postalCode: "1209",
    country: "Bangladesh",
  },
  businessHours: "9am - 6pm",
  provenance: {
    class: "B",
    verified: false,
    source: "Test org source",
    verifiedBy: null,
    verifiedOn: null,
  },
};

describe("SiteHeader Component (WCAG 2.2 AA)", () => {
  it("renders banner landmark and complete official logo lockup", () => {
    render(<SiteHeader navigation={mockNav} organization={mockOrg} />);
    expect(screen.getByRole("banner")).toBeDefined();
    expect(screen.getByRole("link", { name: /Lead Nation Academy Home/i })).toBeDefined();
    const logoImg = screen.getByRole("img", { name: "Lead Nation Academy" });
    expect(logoImg.getAttribute("src")).toBe("/images/brand/logo.png");
    expect(logoImg.getAttribute("src")).not.toBe("/images/brand/logo-crest.png");
  });

  it("renders desktop navigation links and CTA", () => {
    render(<SiteHeader navigation={mockNav} organization={mockOrg} />);
    expect(screen.getByRole("link", { name: "Courses" })).toBeDefined();
    expect(screen.getByRole("link", { name: "About" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Status" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Browse Courses" })).toBeDefined();
  });

  it("renders mobile menu trigger with aria-label and aria-expanded", () => {
    render(<SiteHeader navigation={mockNav} organization={mockOrg} />);
    const trigger = screen.getByRole("button", { name: /Open Navigation Menu/i });
    expect(trigger).toBeDefined();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("tracks the section in view and clears a stale hash over the hero and reviews", async () => {
    const sections = ["courses", "mentors", "reviews", "internships", "contact"];
    const positions = new Map(sections.map((id) => [id, 500]));
    const elements = sections.map((id) => {
      const element = document.createElement("section");
      element.id = id;
      vi.spyOn(element, "getBoundingClientRect").mockImplementation(
        () => ({ top: positions.get(id)!, bottom: positions.get(id)! + 200 }) as DOMRect
      );
      document.body.append(element);
      return element;
    });
    window.history.replaceState(null, "", "/#courses");

    try {
      render(
        <SiteHeader
          navigation={{
            ...mockNav,
            header: {
              ...mockNav.header,
              navItems: sections
                .filter((id) => id !== "reviews")
                .map((id) => ({ label: id, href: `/#${id}` })),
            },
          }}
          organization={mockOrg}
        />
      );
      const nav = screen.getByRole("navigation", { name: "Main Navigation" });
      const courses = within(nav).getByRole("link", { name: "courses" });
      const mentors = within(nav).getByRole("link", { name: "mentors" });
      expect(courses.getAttribute("aria-current")).toBeNull();

      positions.set("courses", 0);
      fireEvent.scroll(window);
      await waitFor(() => expect(courses.getAttribute("aria-current")).toBe("location"));

      positions.set("courses", -300);
      positions.set("mentors", 0);
      fireEvent.scroll(window);
      await waitFor(() => expect(mentors.getAttribute("aria-current")).toBe("location"));

      positions.set("mentors", -300);
      positions.set("reviews", 0);
      fireEvent.scroll(window);
      await waitFor(() => expect(mentors.getAttribute("aria-current")).toBeNull());
      expect(courses.getAttribute("aria-current")).toBeNull();
    } finally {
      elements.forEach((element) => element.remove());
      window.history.replaceState(null, "", "/");
    }
  });
});
