"use client";

import { useState } from "react";
import type { Review } from "@/lib/content";
import { mtoIrgpReviewsCopy as copy } from "@/lib/content/course-irgp-reviews";
import styles from "./mto-irgp-reviews.module.css";

interface MtoIrgpReviewsProps {
  stories: Review[];
}

export function MtoIrgpReviews({ stories }: MtoIrgpReviewsProps) {
  const [paused, setPaused] = useState(false);
  // The parent supplies approved stories; the program check prevents a review from another course appearing here.
  const irgpStories = stories.filter(
    (story) =>
      !story.isPlaceholder &&
      story.provenance.verified &&
      /\bIRGP\b|Industry Readiness Graduate Program/i.test(story.program ?? "")
  );
  const isPreview = irgpStories.length === 0;
  const items = isPreview
    ? copy.demo.map((item) => ({ ...item, designation: copy.participant }))
    : irgpStories.map((story) => ({
        id: story.id,
        quote: story.quote,
        author: story.author,
        designation: story.designation,
      }));
  const loop = items.length > 1;

  const cards = (copyIndex: number) =>
    items.map((item) => (
      <article className={styles.card} key={`${item.id}-${copyIndex}`}>
        <span className={styles.quoteMark} aria-hidden="true">“</span>
        <blockquote className={styles.quote}>{item.quote}</blockquote>
        <div className={styles.identity}>
          <span className={styles.portrait} aria-hidden="true" />
          <div>
            <p className={styles.name}>{item.author}</p>
            <p className={styles.role}>{item.designation}</p>
          </div>
        </div>
      </article>
    ));

  return (
    <section
      id="course-stories"
      className={styles.section}
      aria-labelledby="mto-irgp-reviews-title"
      data-testid="mto-irgp-reviews"
    >
      <header className={styles.header}>
        <div className={styles.heading}>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h2 id="mto-irgp-reviews-title">{copy.title}</h2>
          <p className={styles.introduction}>{copy.introduction}</p>
        </div>
        {loop && (
          <button
            className={styles.motionControl}
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? copy.resume : copy.pause}
          </button>
        )}
      </header>
      {isPreview && <p className={styles.previewNotice}>{copy.previewNotice}</p>}
      <div className={styles.viewport}>
        <div className={`${styles.track} ${loop ? styles.animated : ""}`} data-paused={paused}>
          <div className={styles.group}>{cards(0)}</div>
          {loop && [1, 2, 3].map((copyIndex) => (
            <div className={styles.group} aria-hidden="true" inert key={copyIndex}>
              {cards(copyIndex)}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
