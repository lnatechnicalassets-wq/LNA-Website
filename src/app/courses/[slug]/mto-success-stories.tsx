"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Review } from "@/lib/content";
import styles from "./mto-success-stories.module.css";

interface MtoSuccessStoriesProps {
  stories: Review[];
}

export function filterVerifiedStories(stories: Review[]): Review[] {
  return stories.filter(
    (story) =>
      story.published !== false &&
      !story.isPlaceholder &&
      story.provenance.class === "A" &&
      story.provenance.verified &&
      Boolean(story.portraitSrc)
  );
}

export function MtoSuccessStories({ stories }: MtoSuccessStoriesProps) {
  const verifiedStories = filterVerifiedStories(stories);
  const sectionRef = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (verifiedStories.length === 0) return;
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
  }, [verifiedStories.length]);

  if (verifiedStories.length === 0) {
    return null;
  }

  const [featured, ...others] = verifiedStories;

  return (
    <section
      ref={sectionRef}
      id="course-stories"
      className={styles.section}
      data-entered={entered}
      aria-labelledby="mto-stories-title"
      data-testid="mto-success-stories"
    >
      <header className={styles.header}>
        <p className={styles.eyebrow}>Student Success Stories</p>
        <h2 id="mto-stories-title" className={styles.title}>
          Graduates stepping into MTO roles.
        </h2>
      </header>

      <article className={styles.featured}>
        {featured.portraitSrc && (
          <div className={styles.featuredMedia}>
            <Image
              src={featured.portraitSrc}
              alt={featured.author}
              fill
              sizes="(max-width: 767px) 100vw, 320px"
              className={styles.portrait}
            />
          </div>
        )}
        <div className={styles.featuredBody}>
          <blockquote className={styles.featuredQuote}>“{featured.quote}”</blockquote>
          <footer className={styles.attribution}>
            <strong className={styles.author}>{featured.author}</strong>
            <span className={styles.meta}>
              {[featured.designation, featured.company, featured.batch].filter(Boolean).join(" · ")}
            </span>
          </footer>
        </div>
      </article>

      {others.length > 0 && (
        <ul className={styles.list} aria-label="More graduate stories">
          {others.map((story) => (
            <li key={story.id} className={styles.listItem}>
              {story.portraitSrc && (
                <div className={styles.listMedia}>
                  <Image
                    src={story.portraitSrc}
                    alt={story.author}
                    fill
                    sizes="64px"
                    className={styles.portrait}
                  />
                </div>
              )}
              <div className={styles.listBody}>
                <blockquote className={styles.listQuote}>“{story.quote}”</blockquote>
                <p className={styles.listAttribution}>
                  <strong className={styles.author}>{story.author}</strong>
                  <span className={styles.meta}>
                    {[story.designation, story.company, story.batch].filter(Boolean).join(" · ")}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
