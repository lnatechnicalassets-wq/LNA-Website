"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  House,
  LayoutGrid,
  UsersRound,
  BookOpen,
  Network,
  ClipboardCheck,
  Star,
  CircleHelp,
  CreditCard,
  Video,
  BriefcaseBusiness,
  Target,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { courseProgramGlanceCopy as copy } from "@/lib/content/course-program-glance";
import type { CourseGlanceConfig, CourseNavItem } from "@/lib/courses/course-definition";
import styles from "./course-program-glance.module.css";

type SectionTarget =
  | "overview"
  | "program"
  | "curriculum"
  | "mentors"
  | "how-it-works"
  | "assessment"
  | "stories"
  | "fee"
  | "faq";

interface CourseProgramGlanceProps {
  mentorCount: number;
  fee: string;
  canEnroll: boolean;
  enrollmentHref: string;
  enrollmentLabel: string;
  glanceConfig?: CourseGlanceConfig;
  navigation?: readonly CourseNavItem[];
}

interface ProgramCard {
  label: string;
  description: string;
  icon: LucideIcon;
}

const GLANCE_ICON_MAP = {
  sessions: Video,
  mentors: UsersRound,
  practice: BriefcaseBusiness,
  career: Target,
} as const;

const NAV_ICON_MAP: Record<SectionTarget, LucideIcon> = {
  overview: House,
  program: LayoutGrid,
  mentors: UsersRound,
  curriculum: BookOpen,
  "how-it-works": Network,
  assessment: ClipboardCheck,
  stories: Star,
  fee: CreditCard,
  faq: CircleHelp,
};

export function CourseProgramGlance({
  mentorCount,
  fee,
  canEnroll,
  enrollmentHref,
  enrollmentLabel,
  glanceConfig,
  navigation,
}: CourseProgramGlanceProps) {
  const sectionLinks: ReadonlyArray<{ id: SectionTarget; label: string; icon: LucideIcon }> =
    navigation
      ? navigation.map((item) => ({
          id: item.id,
          label: item.label,
          icon: NAV_ICON_MAP[item.id],
        }))
      : [
          { id: "overview", label: copy.navigation.overview, icon: House },
          { id: "program", label: copy.navigation.program, icon: LayoutGrid },
          { id: "mentors", label: copy.navigation.mentors, icon: UsersRound },
          { id: "curriculum", label: copy.navigation.curriculum, icon: BookOpen },
          { id: "how-it-works", label: copy.navigation["how-it-works"], icon: Network },
          { id: "assessment", label: copy.navigation.assessment, icon: ClipboardCheck },
          { id: "stories", label: copy.navigation.stories, icon: Star },
          { id: "fee", label: copy.navigation.fee, icon: CreditCard },
          { id: "faq", label: copy.navigation.faq, icon: CircleHelp },
        ];
  const navRef = useRef<HTMLElement>(null);
  const [visibleSection, setVisibleSection] = useState<SectionTarget>("overview");
  const [showStickyAction, setShowStickyAction] = useState(false);
  const [pageActionVisible, setPageActionVisible] = useState(false);
  const [compact, setCompact] = useState(false);
  const [selectedCard, setSelectedCard] = useState<number | null>(0);
  const cards: ProgramCard[] = glanceConfig
    ? glanceConfig.items.map((item) => ({
        label: item.label,
        description:
          typeof item.description === "function" ? item.description(mentorCount) : item.description,
        icon: GLANCE_ICON_MAP[item.icon],
      }))
    : [
        { ...copy.items.sessions, icon: Video },
        {
          label: copy.items.mentors.label,
          description:
            mentorCount > 0
              ? copy.items.mentors.description(mentorCount)
              : copy.items.mentors.pending,
          icon: UsersRound,
        },
        { ...copy.items.practice, icon: BriefcaseBusiness },
        { ...copy.items.career, icon: Target },
      ];

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 599px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const headerBottom = Math.max(
        0,
        document.querySelector<HTMLElement>(".lna-public-header")?.getBoundingClientRect().bottom ??
          0
      );
      const nav = navRef.current;
      nav?.style.setProperty("--course-nav-offset", `${headerBottom}px`);
      const navBottom = headerBottom + (nav?.getBoundingClientRect().height ?? 64) + 12;
      const feeNode = document.querySelector<HTMLElement>(
        '[data-testid="course-overview-hero"] [data-testid="course-payable-fee"]'
      );
      setShowStickyAction(
        Boolean(feeNode && feeNode.getBoundingClientRect().bottom <= headerBottom)
      );
      const tuitionAction = document.querySelector<HTMLElement>('[data-testid="mto-tuition"] a');
      const tuitionActionRect = tuitionAction?.getBoundingClientRect();
      setPageActionVisible(
        Boolean(tuitionActionRect && tuitionActionRect.top < window.innerHeight)
      );

      const orderedTargets: Array<{ id: SectionTarget; domId: string }> = [
        { id: "faq", domId: "course-faq" },
        { id: "fee", domId: "course-fee" },
        { id: "stories", domId: "course-stories" },
        { id: "assessment", domId: "course-assessment" },
        { id: "how-it-works", domId: "course-how-it-works" },
        { id: "curriculum", domId: "course-curriculum" },
        { id: "mentors", domId: "course-mentors" },
        { id: "program", domId: "program-glance" },
      ];
      // Sections land just below the sticky bar; sample inside the section so rounding
      // and the intentional scroll gap cannot keep the previous tab highlighted.
      const activeLine = navBottom + 24;
      const activeTarget = orderedTargets.find(
        ({ domId }) =>
          (document.getElementById(domId)?.getBoundingClientRect().top ?? Infinity) <= activeLine
      );
      setVisibleSection(activeTarget ? activeTarget.id : "overview");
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
      <nav
        ref={navRef}
        className={styles.stickyNav}
        aria-label={copy.navigationLabel}
        data-testid="course-sticky-nav"
      >
        <div className={styles.navInner}>
          <div className={styles.navLinks}>
            {sectionLinks.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={styles.navLink}
                aria-current={visibleSection === id ? "location" : undefined}
              >
                <Icon size={15} strokeWidth={1.85} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          {showStickyAction && !pageActionVisible && (
            <div
              className={styles.navAction}
              data-testid="course-sticky-action"
              data-eligible={canEnroll}
            >
              <div className={styles.navPrice}>
                <span>{glanceConfig?.feeLabel ?? copy.feeLabel}</span>
                <strong>{fee}</strong>
              </div>
              {canEnroll ? (
                <Link href={enrollmentHref} className={styles.navEnroll}>
                  {enrollmentLabel}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <span className={styles.navUnavailable}>{copy.enrollmentUnavailable}</span>
              )}
            </div>
          )}
        </div>
      </nav>
      <Reveal>
        <section
          id="program-glance"
          className={styles.section}
          aria-labelledby="program-glance-title"
        >
          <div className={styles.heading}>
            <p className={styles.eyebrow}>{glanceConfig?.eyebrow ?? copy.eyebrow}</p>
            <h2 id="program-glance-title">
              {glanceConfig?.titleLead ?? copy.titleLead}{" "}
              <em className={styles.titleAccent}>
                {glanceConfig?.titleAccent ?? copy.titleAccent}
              </em>
            </h2>
            <p className={styles.introduction}>{glanceConfig?.introduction ?? copy.introduction}</p>
          </div>
          <ul className={styles.cards}>
            {cards.map(({ label, description, icon: Icon }, index) => {
              const expanded = !compact || selectedCard === index;
              return (
                <li key={label} className={styles.card} data-reveal-item data-expanded={expanded}>
                  <button
                    type="button"
                    className={styles.cardHeaderButton}
                    disabled={!compact}
                    aria-expanded={expanded}
                    onClick={() => setSelectedCard((current) => (current === index ? null : index))}
                  >
                    <div className={styles.cardTop}>
                      <span className={styles.cardIcon} aria-hidden="true">
                        <Icon size={22} strokeWidth={1.9} />
                      </span>
                      <span className={styles.cardIndex} aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <h3 className={styles.label}>{label}</h3>
                  </button>
                  <p className={styles.description} data-expanded={expanded}>
                    {description}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      </Reveal>
    </>
  );
}
