"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import { BriefcaseBusiness, ChevronLeft, ChevronRight } from "lucide-react";
import type { Review } from "@/lib/content";
import { mtoIrgpReviewsCopy as copy } from "@/lib/content/course-irgp-reviews";
import styles from "./mto-irgp-reviews.module.css";

interface MtoIrgpReviewsProps { stories: Review[]; }
interface ReviewCard {
  id: string;
  quote: string;
  author: string;
  designation: string;
  company: string;
  portraitSrc?: string;
}

function ReviewPortrait({ item }: { item: ReviewCard }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={styles.portrait} aria-hidden="true">
      {item.portraitSrc && !failed ? (
        <Image src={item.portraitSrc} alt="" fill unoptimized sizes="96px" className={styles.portraitImage} onError={() => setFailed(true)} />
      ) : (
        <span className={styles.initials}>{item.author.split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span>
      )}
    </span>
  );
}

export function MtoIrgpReviews({ stories }: MtoIrgpReviewsProps) {
  const viewportId = useId();
  const [pageSize, setPageSize] = useState(3);
  const [page, setPage] = useState(0);
  // Keep the IRGP/provenance gate; a public preview must never relabel placeholders as verified.
  const irgpStories = stories.filter((story, index) =>
    story.published !== false && !story.isPlaceholder && story.provenance.class === "A" &&
    story.provenance.verified && /\bIRGP\b|Industry Readiness Graduate Program/i.test(story.program ?? "") &&
    stories.findIndex((item) => item.id === story.id) === index
  );
  const isPreview = irgpStories.length === 0;
  const items: ReviewCard[] = isPreview
    ? copy.demo.map((item) => ({ ...item, designation: copy.participant }))
    : irgpStories.map((story) => ({
        id: story.id, quote: story.quote, author: story.author,
        designation: story.designation, company: story.company ?? "", portraitSrc: story.portraitSrc,
      }));
  const employers = isPreview ? [...copy.demoEmployers] : Array.from(new Set(items.map((item) => item.company.trim()).filter(Boolean)));
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, totalPages - 1);
  const visibleItems = items.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mobile = window.matchMedia("(max-width: 760px)");
    const tablet = window.matchMedia("(max-width: 1023px)");
    const sync = () => {
      setPageSize(mobile.matches ? 1 : tablet.matches ? 2 : 3);
      setPage(0);
    };
    sync();
    mobile.addEventListener?.("change", sync);
    tablet.addEventListener?.("change", sync);
    return () => {
      mobile.removeEventListener?.("change", sync);
      tablet.removeEventListener?.("change", sync);
    };
  }, []);

  const move = (direction: number) => setPage(Math.max(0, Math.min(totalPages - 1, currentPage + direction)));

  return (
    <section id="course-stories" className={styles.section} aria-labelledby="mto-irgp-reviews-title" data-testid="mto-irgp-reviews" data-preview={isPreview}>
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.heading}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-irgp-reviews-title">{copy.titleLead} <em>{copy.titleAccent}</em></h2>
        <p className={styles.introduction}>{isPreview ? copy.demoIntroduction : copy.introduction}</p>
      </header>
      {isPreview && <p className={styles.previewNotice}>{copy.previewNotice}</p>}
      {employers.length > 0 && (
        <div className={styles.employerStrip} role="group" aria-label={isPreview ? copy.employerPreviewLabel : copy.employerLabel}>
          <div className={styles.employerIntro}>
            <h3><span aria-hidden="true" />{isPreview ? copy.employerPreviewTitle : copy.employerTitle}</h3>
            <p>{isPreview ? copy.employerPreviewLabel : copy.employerLabel}</p>
          </div>
          <ul className={styles.employerList}>
            {employers.map((employer) => <li key={employer}>{employer}</li>)}
          </ul>
        </div>
      )}
      <div
        id={viewportId}
        className={styles.viewport}
        role="group"
        aria-roledescription="carousel"
        aria-label={copy.carouselLabel}
        tabIndex={totalPages > 1 ? 0 : undefined}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
          if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
        }}
      >
        <div className={styles.cards}>
          {visibleItems.map((item, index) => (
            <article className={styles.card} key={item.id} data-tone={((currentPage * pageSize + index) % 3) + 1}>
              <header className={styles.identity}>
                <ReviewPortrait key={`${item.id}:${item.portraitSrc}`} item={item} />
                <div className={styles.person}>
                  <h3 className={styles.name}>{item.author}</h3>
                  <p className={styles.role}>{item.designation}</p>
                </div>
              </header>
              <div className={styles.cardBody}>
                <span className={styles.quoteMark} aria-hidden="true">“</span>
                <blockquote className={styles.quote}>{item.quote}</blockquote>
                {item.company && (
                  <footer className={styles.employerFooter}>
                    <BriefcaseBusiness size={22} strokeWidth={1.6} aria-hidden="true" />
                    <span className={styles.affiliationLabel}>{isPreview ? copy.demoCompanyLabel : copy.companyLabel}</span>
                    <span className={styles.company}>{item.company}</span>
                  </footer>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
      <nav className={styles.pagination} aria-label={copy.paginationLabel}>
        <button type="button" className={styles.previous} onClick={() => move(-1)} disabled={currentPage === 0} aria-label={copy.previous} aria-controls={viewportId}><ChevronLeft size={25} aria-hidden="true" /></button>
        <span className={styles.pageCount} role="status" aria-live="polite" aria-atomic="true" aria-label={copy.pageLabel(currentPage + 1, totalPages)}>{currentPage + 1} / {totalPages}</span>
        <button type="button" className={styles.next} onClick={() => move(1)} disabled={currentPage >= totalPages - 1} aria-label={copy.next} aria-controls={viewportId}><ChevronRight size={25} aria-hidden="true" /></button>
      </nav>
    </section>
  );
}
