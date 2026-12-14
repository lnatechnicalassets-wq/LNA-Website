"use client";

import { useId, useState } from "react";
import {
  CalendarDays, Laptop, UsersRound, Award, BriefcaseBusiness, CreditCard,
  Headset, MessageCircleMore, Phone, Mail, CalendarClock, ArrowUpRight,
  BookOpen, Layers, MapPin, MousePointer2, CircleHelp, type LucideIcon,
} from "lucide-react";
import type { FaqItem } from "@/lib/content";
import { mtoFaqCopy as copy } from "@/lib/content/course-faq-tuition";
import styles from "./mto-editorial-faq.module.css";

interface MtoEditorialFaqProps { faqs: FaqItem[]; courseId: string; }
const questionIcons: Record<string, LucideIcon> = {
  calendar: CalendarDays, laptop: Laptop, users: UsersRound, award: Award,
  briefcase: BriefcaseBusiness, "credit-card": CreditCard, book: BookOpen,
  layers: Layers, "map-pin": MapPin, pointer: MousePointer2, help: CircleHelp,
};
const contactIcons: Record<string, LucideIcon> = { whatsapp: MessageCircleMore, call: Phone, email: Mail };

export function MtoEditorialFaq({ faqs, courseId }: MtoEditorialFaqProps) {
  const instanceId = useId();
  const [openId, setOpenId] = useState<string | null>(null);
  // Keep general homepage FAQs out of course-specific admissions guidance.
  const courseFaqs = faqs.filter((item) => item.courseId === courseId);
  const items = courseFaqs.length ? courseFaqs : copy.fallback;
  const activeId = openId === null ? items[0]?.id : openId;

  return (
    <section id="course-faq" className={styles.section} aria-labelledby="mto-faq-title" data-testid="mto-faq">
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-faq-title">{copy.titleLead} <em>{copy.titleAccent}</em></h2>
        <p className={styles.description}><span className={styles.desktopCopy}>{copy.introduction}</span><span className={styles.mobileCopy}>{copy.mobileIntroduction}</span></p>
      </header>

      <aside className={styles.support} aria-labelledby={`${instanceId}-support`}>
        <header className={styles.supportHeading}>
          <span className={styles.supportIcon} aria-hidden="true">
            <Headset size={30} strokeWidth={1.9} />
          </span>
          <div><h3 id={`${instanceId}-support`}>{copy.support.title}</h3><p>{copy.support.introduction}</p></div>
        </header>
        <div className={styles.supportActions}>
          {copy.support.actions.map((action) => {
            const Icon = contactIcons[action.id] ?? MessageCircleMore;
            const iconVisual = action.id === "whatsapp" ? (
              <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
                <circle cx="16" cy="16" r="14" fill="#25D366" />
                <path
                  d="M22.2 18.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-2-1.8-2.3-.2-.3 0-.5.1-.6.2-.2.3-.4.5-.6.2-.2.2-.3.3-.5.1-.2 0-.4 0-.6-.1-.2-.7-1.7-1-2.3-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.7s1.2 3.1 1.3 3.3c.2.2 2.3 3.5 5.6 4.9.8.3 1.4.5 1.9.7.8.2 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.2-.6-.4Z"
                  fill="#FFFFFF"
                />
              </svg>
            ) : (
              <Icon size={24} strokeWidth={2} />
            );
            const content = <>
              <span className={styles.contactIcon} aria-hidden="true">{iconVisual}</span>
              <span className={styles.contactText}>
                <strong><span className={styles.desktopCopy}>{action.label}</span><span className={styles.mobileCopy}>{action.mobileLabel}</span></strong>
                <span className={styles.contactDetail}>{action.detail}</span>
              </span>
              <ArrowUpRight className={styles.contactArrow} size={25} aria-hidden="true" />
            </>;
            return action.href ? (
              <a className={styles.contactAction} key={action.id} href={action.href} data-channel={action.id} target={action.id === "whatsapp" ? "_blank" : undefined} rel={action.id === "whatsapp" ? "noopener noreferrer" : undefined}>{content}</a>
            ) : (
              <button className={styles.contactAction} key={action.id} type="button" data-channel={action.id} disabled>{content}</button>
            );
          })}
        </div>
        {copy.support.hours && <div className={styles.hours}><CalendarClock size={28} strokeWidth={1.7} aria-hidden="true" /><div><strong>{copy.support.hoursLabel}</strong><p>{copy.support.hours}</p></div></div>}
        <a className={styles.contactFormLink} href={copy.askAdmissionsHref}>{copy.askAdmissions}<ArrowUpRight size={16} aria-hidden="true" /></a>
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
                <button type="button" id={questionId} className={styles.question} aria-expanded={isOpen} aria-controls={answerId} onClick={() => setOpenId(isOpen ? "" : item.id)}>
                  <span className={styles.questionIcon} aria-hidden="true"><Icon size={27} strokeWidth={1.8} /></span>
                  <span className={styles.questionText}>{item.question}</span>
                  <span className={styles.symbol} aria-hidden="true">{isOpen ? "−" : "+"}</span>
                </button>
              </h3>
              <div className={styles.answer} id={answerId} role="region" aria-labelledby={questionId} hidden={!isOpen}>{item.answer}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
