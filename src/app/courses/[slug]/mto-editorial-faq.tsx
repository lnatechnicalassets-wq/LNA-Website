"use client";

import { useId, useState } from "react";
import {
  CalendarDays,
  Laptop,
  UsersRound,
  Award,
  BriefcaseBusiness,
  CreditCard,
  Headset,
  MessageCircleMore,
  Phone,
  Mail,
  CalendarClock,
  ArrowUpRight,
  BookOpen,
  Layers,
  MapPin,
  MousePointer2,
  CircleHelp,
  type LucideIcon,
} from "lucide-react";
import type { FaqItem } from "@/lib/content";
import { mtoFaqCopy as copy } from "@/lib/content/course-faq-tuition";
import type { CourseFaqConfig } from "@/lib/courses/course-definition";
import styles from "./mto-editorial-faq.module.css";

interface MtoEditorialFaqProps {
  faqs: FaqItem[];
  courseId: string;
  config?: CourseFaqConfig;
}
const questionIcons: Record<string, LucideIcon> = {
  calendar: CalendarDays,
  laptop: Laptop,
  users: UsersRound,
  award: Award,
  briefcase: BriefcaseBusiness,
  "credit-card": CreditCard,
  book: BookOpen,
  layers: Layers,
  "map-pin": MapPin,
  pointer: MousePointer2,
  help: CircleHelp,
};
const contactIcons: Record<string, LucideIcon> = {
  whatsapp: MessageCircleMore,
  call: Phone,
  email: Mail,
};

export function MtoEditorialFaq({ faqs, courseId, config }: MtoEditorialFaqProps) {
  const instanceId = useId();
  const [openId, setOpenId] = useState<string | null>(null);
  // Keep general homepage FAQs out of course-specific admissions guidance.
  const courseFaqs = faqs.filter((item) => item.courseId === courseId);
  const items = courseFaqs.length ? courseFaqs : (config?.fallback ?? copy.fallback);
  const activeId = openId === null ? items[0]?.id : openId;

  if (items.length === 0) return null;

  return (
    <section
      id="course-faq"
      className={styles.section}
      aria-labelledby="mto-faq-title"
      data-testid="mto-faq"
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{config?.eyebrow ?? copy.eyebrow}</p>
        <h2 id="mto-faq-title">
          {config?.titleLead ?? copy.titleLead} <em>{config?.titleAccent ?? copy.titleAccent}</em>
        </h2>
        <p className={styles.description}>
          <span className={styles.desktopCopy}>{config?.introduction ?? copy.introduction}</span>
          <span className={styles.mobileCopy}>
            {config?.mobileIntroduction ?? copy.mobileIntroduction}
          </span>
        </p>
      </header>

      <aside className={styles.support} aria-labelledby={`${instanceId}-support`}>
        <header className={styles.supportHeading}>
          <span className={styles.supportIcon} aria-hidden="true">
            <Headset size={30} strokeWidth={1.9} />
          </span>
          <div>
            <h3 id={`${instanceId}-support`}>{copy.support.title}</h3>
            <p>{copy.support.introduction}</p>
          </div>
        </header>
        <div className={styles.supportActions}>
          {copy.support.actions.map((action) => {
            const Icon = contactIcons[action.id] ?? MessageCircleMore;
            const iconVisual =
              action.id === "whatsapp" ? (
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path
                    d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.14c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.37c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.23 8.24Zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.02 2.56c.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.07-.11-.23-.17-.48-.29Z"
                    fill="currentColor"
                  />
                </svg>
              ) : (
                <Icon size={24} strokeWidth={2} />
              );
            const content = (
              <>
                <span className={styles.contactIcon} aria-hidden="true">
                  {iconVisual}
                </span>
                <span className={styles.contactText}>
                  <strong>
                    <span className={styles.desktopCopy}>{action.label}</span>
                    <span className={styles.mobileCopy}>{action.mobileLabel}</span>
                  </strong>
                  <span className={styles.contactDetail}>{action.detail}</span>
                </span>
                <ArrowUpRight className={styles.contactArrow} size={25} aria-hidden="true" />
              </>
            );
            return action.href ? (
              <a
                className={styles.contactAction}
                key={action.id}
                href={action.href}
                data-channel={action.id}
                target={action.id === "whatsapp" ? "_blank" : undefined}
                rel={action.id === "whatsapp" ? "noopener noreferrer" : undefined}
              >
                {content}
              </a>
            ) : (
              <button
                className={styles.contactAction}
                key={action.id}
                type="button"
                data-channel={action.id}
                disabled
              >
                {content}
              </button>
            );
          })}
        </div>
        {copy.support.hours && (
          <div className={styles.hours}>
            <CalendarClock size={28} strokeWidth={1.7} aria-hidden="true" />
            <div>
              <strong>{copy.support.hoursLabel}</strong>
              <p>{copy.support.hours}</p>
            </div>
          </div>
        )}
        <a className={styles.contactFormLink} href={copy.askAdmissionsHref}>
          {copy.askAdmissions}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </aside>

      <div className={styles.questions}>
        {items.map((item, index) => {
          const Icon = questionIcons[item.icon] ?? CircleHelp;
          const isOpen = activeId === item.id;
          const answerId = `${instanceId}-answer-${index}`;
          const questionId = `${instanceId}-question-${index}`;
          return (
            <div className={styles.item} key={item.id} data-open={isOpen}>
              <h3>
                <button
                  type="button"
                  id={questionId}
                  className={styles.question}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => setOpenId(isOpen ? "" : item.id)}
                >
                  <span className={styles.questionIcon} aria-hidden="true">
                    <Icon size={27} strokeWidth={1.8} />
                  </span>
                  <span className={styles.questionText}>{item.question}</span>
                  <span className={styles.symbol} aria-hidden="true">
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
              </h3>
              <div
                className={styles.answer}
                id={answerId}
                role="region"
                aria-labelledby={questionId}
                hidden={!isOpen}
              >
                {item.answer}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
