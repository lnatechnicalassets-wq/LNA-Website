"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Mentor } from "@/lib/content";
import { mentorShowcaseCopy, type MentorShowcaseLayout } from "@/lib/content/mentor-showcase";
import { getMentorAvatar, getMentorCompanyLogos } from "@/lib/mentors";
import { OfficialCompanyLogo } from "./company-logo";
import { useMentorQuickView } from "./mentor-quick-view-context";
import styles from "./mentor-showcase.module.css";

type PortraitSize = "feature" | "card" | "thumbnail";

const portraitSizes: Record<PortraitSize, string> = {
  feature: "(max-width: 740px) 94vw, (max-width: 1240px) 46vw, 640px",
  card: "(max-width: 540px) 32vw, (max-width: 850px) 45vw, 340px",
  thumbnail: "48px",
};

function Portrait({ mentor, index, size }: { mentor: Mentor; index: number; size: PortraitSize }) {
  const src = getMentorAvatar(mentor, index);

  return (
    <div className={styles.portrait} data-size={size}>
      <Image
        src={src}
        alt={size === "thumbnail" ? "" : mentor.name}
        unoptimized
        fill
        sizes={portraitSizes[size]}
      />
    </div>
  );
}

function MentorDetails({ mentor, featured = false }: { mentor: Mentor; featured?: boolean }) {
  const { openQuickView } = useMentorQuickView();
  const logos = getMentorCompanyLogos(mentor).slice(0, featured ? 2 : 1);

  return (
    <div className={styles.details}>
      <h3>{mentor.name}</h3>
      {mentor.role && <p className={styles.role}>{mentor.role}</p>}
      {mentor.organization && <p className={styles.organization}>{mentor.organization}</p>}
      {logos.length > 0 && (
        <div className={styles.logos}>
          {logos.map((logo) => (
            <OfficialCompanyLogo key={logo.src} {...logo} size="card" compact />
          ))}
        </div>
      )}
      <button
        type="button"
        className={styles.profile}
        aria-label={mentorShowcaseCopy.viewFor(mentor.name)}
        onClick={() => openQuickView(mentor)}
      >
        {mentorShowcaseCopy.view}
        <ArrowUpRight aria-hidden="true" size={16} />
      </button>
    </div>
  );
}

export function MentorShowcase({
  layout,
  mentors,
  initialMentorId,
}: {
  layout: Exclude<MentorShowcaseLayout, "current">;
  mentors: Mentor[];
  initialMentorId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialMentorId);
  const activeIndex = Math.max(
    0,
    mentors.findIndex((mentor) => mentor.id === selectedId)
  );
  const active = mentors[activeIndex];

  const showcaseRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLUListElement>(null);
  const [selection, setSelection] = useState(0);
  const [direction, setDirection] = useState<"next" | "previous">("next");
  const [railOverflow, setRailOverflow] = useState(false);

  useEffect(() => {
    const showcase = showcaseRef.current;
    if (!showcase || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.entered = "true";
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2 }
    );
    showcase.querySelectorAll("[data-movement]:not([data-entered])").forEach((node) => {
      observer.observe(node);
    });
    return () => observer.disconnect();
  }, [layout, mentors, active.id]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const update = () => setRailOverflow(rail.scrollWidth > rail.clientWidth + 1);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [layout, mentors]);

  function selectMentor(index: number) {
    if (index === activeIndex) return;
    setDirection(index < activeIndex ? "previous" : "next");
    setSelection((current) => current + 1);
    setSelectedId(mentors[index].id);
  }

  function scrollRail(direction: number) {
    const rail = railRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail?.scrollBy({
      left: direction * rail.clientWidth * 0.75,
      behavior: reduced ? "auto" : "smooth",
    });
  }

  return (
    <div ref={showcaseRef} className={styles.showcase} data-layout={layout}>
      {layout !== "editorial" && (
        <div className={styles.spotlight}>
          <div
            className={styles.feature}
            key={active.id}
            data-movement={layout}
            data-direction={direction}
            data-selected={selection > 0 ? "true" : undefined}
          >
            <Portrait mentor={active} index={activeIndex} size="feature" />
            <div className={styles.featureBody}>
              <p className={styles.eyebrow}>{mentorShowcaseCopy.featured}</p>
              <MentorDetails mentor={active} featured />
            </div>
          </div>
          {mentors.length > 1 && (
            <div className={styles.selector}>
              <p className="sr-only" role="status">
                {active.name}
              </p>
              <ul className={styles.rail} ref={railRef} aria-label={mentorShowcaseCopy.choose}>
                {mentors.map((mentor, index) => (
                  <li key={mentor.id}>
                    <button
                      type="button"
                      aria-pressed={mentor.id === active.id}
                      className={styles.railButton}
                      onClick={() => selectMentor(index)}
                    >
                      <Portrait mentor={mentor} index={index} size="thumbnail" />
                      <span>{mentor.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {layout === "industry" && railOverflow && (
                <div className={styles.railControls}>
                  <button
                    aria-label={mentorShowcaseCopy.previousMentors}
                    type="button"
                    onClick={() => scrollRail(-1)}
                  >
                    <ChevronLeft aria-hidden="true" size={20} />
                  </button>
                  <button
                    aria-label={mentorShowcaseCopy.nextMentors}
                    type="button"
                    onClick={() => scrollRail(1)}
                  >
                    <ChevronRight aria-hidden="true" size={20} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {layout === "editorial" && (
        <ul className={styles.grid} aria-label={mentorShowcaseCopy.browse}>
          {mentors.map((mentor, index) => (
            <li key={mentor.id} className={styles.card} data-movement="editorial">
              <Portrait mentor={mentor} index={index} size="card" />
              <MentorDetails mentor={mentor} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
