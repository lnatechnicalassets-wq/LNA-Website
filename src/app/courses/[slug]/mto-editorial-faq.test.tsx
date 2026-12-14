import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FaqItem } from "@/lib/content";
import { MtoEditorialFaq } from "./mto-editorial-faq";

afterEach(cleanup);

describe("MTO editorial FAQ", () => {
  it("opens the first answer and allows a different question to be opened", () => {
    render(<MtoEditorialFaq faqs={[]} courseId="mto-readiness" />);
    const first = screen.getByRole("button", { name: /How is the program structured/i });
    expect(first.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/Eight weeks include 16 live sessions/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /What is the final assessment/i }));
    expect(first.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText(/timed reasoning, a group case/)).toBeTruthy();
  });

  it("uses approved course FAQs without mixing in generic homepage questions", () => {
    const faq: FaqItem = {
      id: "approved-mto",
      question: "What is included in this MTO batch?",
      answer: "Approved course-specific answer for the batch.",
      category: "program",
      icon: "help",
      order: 1,
      published: true,
      courseId: "mto-readiness",
      provenance: { class: "A", verified: true, source: "Approved test fixture", verifiedBy: "Editor", verifiedOn: "2026-12-13" },
    };
    render(<MtoEditorialFaq faqs={[{ ...faq, id: "generic", courseId: undefined, question: "Generic question?" }, faq]} courseId="mto-readiness" />);
    expect(screen.getByText("What is included in this MTO batch?")).toBeTruthy();
    expect(screen.queryByText("Generic question?")).toBeNull();
  });

  it("keeps the owner-provided WhatsApp destination and the existing admissions form link", () => {
    render(<MtoEditorialFaq faqs={[]} courseId="mto-readiness" />);
    expect(screen.getByRole("link", { name: /WhatsApp/i }).getAttribute("href")).toBe("https://wa.me/message/OKHV5EGPO7MHI1");
    expect(screen.getByRole("link", { name: /Ask admissions/i }).getAttribute("href")).toBe("/#contact");
    expect(screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-expanded"))).toHaveLength(6);
  });

});
