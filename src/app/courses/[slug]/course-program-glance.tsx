"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { courseProgramGlanceCopy as copy } from "@/lib/content/course-program-glance";
import styles from "./course-program-glance.module.css";

type SectionTarget = "overview" | "program" | "curriculum" | "mentors" | "how-it-works";

interface CourseProgramGlanceProps {
  mentorCount: number;
  fee: string;
  canEnroll: boolean;
  enrollmentHref: string;
  enrollmentLabel: string;
}

interface ProgramCard {
  label: string;
  value: string;
  subtitle: string;
  note: string;
  description: string;
  metric?: boolean;
}

const sectionLinks: ReadonlyArray<{ id: SectionTarget; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "program", label: "At a glance" },
  { id: "mentors", label: "Mentors" },
  { id: "curriculum", label: "Curriculum" },
  { id: "how-it-works", label: "How it works" },
];

export function CourseProgramGlance({
  mentorCount,
  fee,
  canEnroll,
  enrollmentHref,
  enrollmentLabel,
}: CourseProgramGlanceProps) {
  const navRef = useRef<HTMLElement>(null);
  const [visibleSection, setVisibleSection] = useState<SectionTarget>("overview");
  const [showStickyAction, setShowStickyAction] = useState(false);
  const [workflowActionVisible, setWorkflowActionVisible] = useState(false);
  const cards: ProgramCard[] = [
    { ...copy.items.sessions, metric: true },
    {
      ...copy.items.mentors,
      value: mentorCount > 0 ? String(mentorCount) : "\u2014",
      description: mentorCount > 0 ? copy.items.mentors.description : copy.items.mentors.pending,
      metric: true,
    },
    copy.items.practice,
    copy.items.career,
  ];

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const headerBottom = Math.max(
        0,
        document.querySelector<HTMLElement>(".lna-public-header")?.getBoundingClientRect().bottom ?? 0
      );
      const nav = navRef.current;
      nav?.style.setProperty("--course-nav-offset", `${headerBottom}px`);
      const navBottom = headerBottom + (nav?.getBoundingClientRect().height ?? 64) + 12;
      const feeNode = document.querySelector<HTMLElement>(
        '[data-testid="course-overview-hero"] [data-testid="course-payable-fee"]'
      );
      setShowStickyAction(Boolean(feeNode && feeNode.getBoundingClientRect().bottom <= headerBottom));
      const workflowAction = document.querySelector<HTMLElement>('[data-testid="mto-workflow-action"]');
      const workflowActionRect = workflowAction?.getBoundingClientRect();
      setWorkflowActionVisible(
        Boolean(workflowActionRect && workflowActionRect.top < window.innerHeight && workflowActionRect.bottom > navBottom)
      );

      const workflowTop = document.getElementById("course-how-it-works")?.getBoundingClientRect().top ?? Infinity;
      const curriculumTop = document.getElementById("course-curriculum")?.getBoundingClientRect().top ?? Infinity;
      const mentorsTop = document.getElementById("course-mentors")?.getBoundingClientRect().top ?? Infinity;
      const programTop = document.getElementById("program-glance")?.getBoundingClientRect().top ?? Infinity;
      setVisibleSection(
        workflowTop <= navBottom
          ? "how-it-works"
          : curriculumTop <= navBottom
            ? "curriculum"
            : mentorsTop <= navBottom
              ? "mentors"
              : programTop <= navBottom
                ? "program"
                : "overview"
      );
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const navigate = (target: SectionTarget) => {
    setVisibleSection(target);
    const element =
      target === "overview"
        ? document.querySelector<HTMLElement>('[data-testid="course-overview-hero"]')
        : document.getElementById(target === "program" ? "program-glance" : `course-${target}`);
    if (!element) return;
    const headerHeight = Math.max(
      0,
      document.querySelector<HTMLElement>(".lna-public-header")?.getBoundingClientRect().bottom ?? 0
    );
    const navHeight = navRef.current?.getBoundingClientRect().height ?? 64;
    const offset = target === "overview" ? headerHeight + 12 : headerHeight + navHeight + 12;
    const top = Math.max(0, window.scrollY + element.getBoundingClientRect().top - offset);
    window.scrollTo({
      top,
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <>
      <nav ref={navRef} className={styles.stickyNav} aria-label="On this course page" data-testid="course-sticky-nav">
        <div className={styles.navInner}>
          <div className={styles.navLinks}>
            {sectionLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => navigate(link.id)}
                className={styles.navLink}
                aria-current={visibleSection === link.id ? "location" : undefined}
              >
                {link.label}
              </button>
            ))}
          </div>
          {showStickyAction && !workflowActionVisible && (
            <div className={styles.navAction} data-testid="course-sticky-action">
              <div className={styles.navPrice}>
                <span>Program fee</span>
                <strong>{fee}</strong>
              </div>
              {canEnroll ? (
                <Link href={enrollmentHref} className={styles.navEnroll}>
                  {enrollmentLabel}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <span className={styles.navUnavailable}>Enrollment unavailable</span>
              )}
            </div>
          )}
        </div>
      </nav>
      <Reveal>
        <section id="program-glance" className={styles.section} aria-labelledby="program-glance-title">
          <div className={styles.heading}>
            <p className={styles.eyebrow}>{copy.eyebrow}</p>
            <h2 id="program-glance-title">{copy.title}</h2>
            <p className={styles.introduction}>{copy.introduction}</p>
          </div>
          <ul className={styles.cards}>
            {cards.map((card) => (
              <li key={card.label} className={styles.card} data-reveal-item>
                <div className={styles.cardTop}>
                  <h3 className={styles.label}>{card.label}</h3>
                  <strong className={card.metric ? styles.metric : styles.value}>{card.value}</strong>
                  <p className={styles.subtitle}>{card.subtitle}</p>
                </div>
                <div className={styles.cardBottom}>
                  <p className={styles.note}>{card.note}</p>
                  <p className={styles.description}>{card.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </Reveal>
    </>
  );
}
