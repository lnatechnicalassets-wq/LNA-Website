"use client";

import { useState } from "react";
import Link from "next/link";
import type { FaqItem } from "@/lib/content";
import { mtoFaqCopy as copy } from "@/lib/content/course-faq-tuition";
import styles from "./mto-editorial-faq.module.css";

interface MtoEditorialFaqProps {
  faqs: FaqItem[];
  courseId: string;
}

export function MtoEditorialFaq({ faqs, courseId }: MtoEditorialFaqProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  // General homepage FAQs must not appear as course-specific admissions advice.
  const courseFaqs = faqs.filter((item) => item.courseId === courseId);
  const items = courseFaqs.length ? courseFaqs : copy.fallback;
  const activeId = openId === null ? items[0]?.id : openId;

  return (
    <section id="course-faq" className={styles.section} aria-labelledby="mto-faq-title" data-testid="mto-faq">
      <div className={styles.intro}>
        <div>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h2 id="mto-faq-title">{copy.title}</h2>
          <p className={styles.description}>{copy.introduction}</p>
        </div>
        <Link className={styles.contact} href={copy.askAdmissionsHref}>
          {copy.askAdmissions} <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className={styles.questions}>
        {items.map((item, index) => {
          const isOpen = activeId === item.id;
          const answerId = `mto-faq-answer-${index}`;
          return (
            <div className={styles.item} key={item.id}>
              <h3>
                <button
                  type="button"
                  className={styles.question}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => setOpenId(isOpen ? "" : item.id)}
                >
                  <span className={styles.number}>{String(index + 1).padStart(2, "0")}</span>
                  <span className={styles.questionText}>{item.question}</span>
                  <span className={styles.symbol} aria-hidden="true">{isOpen ? "−" : "+"}</span>
                </button>
              </h3>
              <div className={styles.answer} id={answerId} hidden={!isOpen}>
                {item.answer}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
