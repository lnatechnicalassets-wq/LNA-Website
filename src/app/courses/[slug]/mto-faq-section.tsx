"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Minus } from "lucide-react";
import type { FaqItem } from "@/lib/content";
import styles from "./mto-faq-section.module.css";

interface MtoFaqSectionProps {
  faqs: FaqItem[];
}

export function filterVerifiedFaqs(faqs: FaqItem[]): FaqItem[] {
  return faqs.filter(
    (item) =>
      item.published !== false &&
      item.provenance.verified &&
      (item.courseId === "mto-readiness" || item.courseId === "mto")
  );
}

export function MtoFaqSection({ faqs }: MtoFaqSectionProps) {
  const verifiedFaqs = filterVerifiedFaqs(faqs);
  const [openId, setOpenId] = useState<string | null>(verifiedFaqs[0]?.id ?? null);
  const sectionRef = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (verifiedFaqs.length === 0) return;
    const el = sectionRef.current;
    if (
      !el ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setEntered(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setEntered(true);
        observer.disconnect();
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [verifiedFaqs.length]);

  if (verifiedFaqs.length === 0) {
    return null;
  }

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      ref={sectionRef}
      id="course-faq"
      className={styles.section}
      data-entered={entered}
      aria-labelledby="mto-faq-title"
      data-testid="mto-faq-section"
    >
      <div className={styles.grid}>
        <header className={styles.headingCol}>
          <p className={styles.eyebrow}>Frequently Asked Questions</p>
          <h2 id="mto-faq-title" className={styles.title}>
            Common questions about the MTO Readiness Program.
          </h2>
          <p className={styles.intro}>
            Answers on eligibility, offline sessions in Dhaka, assessment, and enrollment.
          </p>
          <Link href="/#contact" className={styles.contactLink}>
            <span>Contact admissions</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <div className={styles.accordion} role="region" aria-label="Frequently Asked Questions">
          {verifiedFaqs.map((item) => {
            const isOpen = openId === item.id;
            const triggerId = `mto-faq-trigger-${item.id}`;
            const panelId = `mto-faq-panel-${item.id}`;

            return (
              <div
                key={item.id}
                className={styles.item}
                data-open={isOpen ? "true" : "false"}
              >
                <h3 className={styles.questionHeading}>
                  <button
                    type="button"
                    id={triggerId}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(item.id)}
                    className={styles.trigger}
                  >
                    <span className={styles.questionText}>{item.question}</span>
                    <span className={styles.iconWrap} aria-hidden="true">
                      {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  hidden={!isOpen}
                  className={styles.panel}
                >
                  <p className={styles.answer}>{item.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
