"use client";

import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { BriefcaseBusiness, ChevronLeft, ChevronRight } from "lucide-react";
import type { Review } from "@/lib/content";
import { mtoIrgpReviewsCopy as copy } from "@/lib/content/course-irgp-reviews";
import type { CourseReviewsConfig } from "@/lib/courses/course-definition";
import styles from "./mto-irgp-reviews.module.css";

interface MtoIrgpReviewsProps {
  stories: Review[];
  config?: CourseReviewsConfig;
}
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
        <Image
          src={item.portraitSrc}
          alt=""
          fill
          unoptimized
          sizes="96px"
          className={styles.portraitImage}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={styles.initials}>
          {item.author
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join("")}
        </span>
      )}
    </span>
  );
}

export function MtoIrgpReviews({ stories, config }: MtoIrgpReviewsProps) {
  const viewportId = useId();
  const touchStartXRef = useRef<number | null>(null);
  const [activeMobileIndex, setActiveMobileIndex] = useState(0);
  const [pageSize, setPageSize] = useState(3);
  const [page, setPage] = useState(0);
  const [loopOffset, setLoopOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  // Keep the IRGP/provenance gate; a public preview must never relabel placeholders as verified.
  const irgpStories = stories.filter(
    (story, index) =>
      story.published !== false &&
      !story.isPlaceholder &&
      story.provenance.class === "A" &&
      story.provenance.verified &&
      /\bIRGP\b|Industry Readiness Graduate Program/i.test(story.program ?? "") &&
      stories.findIndex((item) => item.id === story.id) === index
  );
  const allowDemoPreview = config ? config.allowDemoPreview : true;
  const isPreview = irgpStories.length === 0 && allowDemoPreview;
  const items: ReviewCard[] = isPreview
    ? copy.demo.map((item) => ({ ...item, designation: copy.participant }))
    : irgpStories.map((story) => ({
        id: story.id,
        quote: story.quote,
        author: story.author,
        designation: story.designation,
        company: story.company ?? "",
        portraitSrc: story.portraitSrc,
      }));
  const employers = isPreview
    ? copy.demoEmployers
    : Array.from(new Set(items.map((item) => item.company.trim()).filter(Boolean))).map((name) => ({
        name,
        logoSrc: undefined as string | undefined,
      }));
  const totalPages = isPreview ? items.length : Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = isPreview ? loopOffset % items.length : Math.min(page, totalPages - 1);
  const visibleItems = isPreview
    ? Array.from(
        { length: Math.min(pageSize, items.length) },
        (_, idx) => items[(loopOffset + idx) % items.length]
      )
    : items.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mobile = window.matchMedia("(max-width: 760px)");
    const tablet = window.matchMedia("(max-width: 1023px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setPageSize(mobile.matches ? 1 : tablet.matches ? 2 : 3);
      setPage(0);
    };
    const syncMotion = () => setReducedMotion(motion.matches);
    sync();
    syncMotion();
    mobile.addEventListener?.("change", sync);
    tablet.addEventListener?.("change", sync);
    motion.addEventListener?.("change", syncMotion);
    return () => {
      mobile.removeEventListener?.("change", sync);
      tablet.removeEventListener?.("change", sync);
      motion.removeEventListener?.("change", syncMotion);
    };
  }, []);

  useEffect(() => {
    if (!isPreview || paused || reducedMotion || items.length <= 1) return;
    const timer = window.setInterval(() => {
      setLoopOffset((current) => (current + 1) % items.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [isPreview, paused, reducedMotion, items.length]);

  useEffect(() => {
    if (!isPreview || pageSize !== 1 || paused || reducedMotion || items.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveMobileIndex((current) => (current + 1) % items.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isPreview, pageSize, paused, reducedMotion, items.length]);

  const move = (direction: number) => {
    if (isPreview) {
      setLoopOffset((current) => (current + direction + items.length) % items.length);
      return;
    }
    setPage(Math.max(0, Math.min(totalPages - 1, currentPage + direction)));
  };

  const goToMobileCard = (index: number) => {
    setActiveMobileIndex(Math.max(0, Math.min(items.length - 1, index)));
  };

  if (items.length === 0) return null;

  return (
    <section
      id="course-stories"
      className={styles.section}
      aria-labelledby="mto-irgp-reviews-title"
      data-testid="mto-irgp-reviews"
      data-preview={isPreview}
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.heading}>
        <p className={styles.eyebrow}>{config?.eyebrow ?? copy.eyebrow}</p>
        <h2 id="mto-irgp-reviews-title">
          {config?.titleLead ?? copy.titleLead} <em>{config?.titleAccent ?? copy.titleAccent}</em>
        </h2>
        <p className={styles.introduction}>
          {isPreview ? copy.demoIntroduction : (config?.introduction ?? copy.introduction)}
        </p>
      </header>
      {employers.length > 0 && (
        <div
          className={styles.employerStrip}
          role="group"
          aria-label={isPreview ? copy.employerPreviewLabel : copy.employerLabel}
        >
          <div className={styles.employerIntro}>
            <h3>{isPreview ? copy.employerPreviewTitle : copy.employerTitle}</h3>
            <p>{isPreview ? copy.employerPreviewLabel : copy.employerLabel}</p>
          </div>
          <ul className={styles.employerList}>
            {employers.map((employer) => (
              <li key={employer.name}>
                {employer.logoSrc ? (
                  <span className={styles.employerLogoFrame}>
                    <Image
                      src={employer.logoSrc}
                      alt={employer.name}
                      fill
                      sizes="136px"
                      className={styles.employerLogo}
                    />
                  </span>
                ) : (
                  employer.name
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isPreview ? (
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
          }}
        >
          <div
            id={viewportId}
            className={styles.marqueeViewport}
            style={{ "--mobile-index": activeMobileIndex } as CSSProperties}
            role="region"
            aria-label={copy.carouselLabel}
            onTouchStart={(event) => {
              setPaused(true);
              touchStartXRef.current = event.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(event) => {
              setPaused(false);
              const startX = touchStartXRef.current;
              touchStartXRef.current = null;
              const endX = event.changedTouches[0]?.clientX;
              if (startX === null || endX === undefined) return;
              const delta = startX - endX;
              if (Math.abs(delta) > 36) {
                goToMobileCard(activeMobileIndex + (delta > 0 ? 1 : -1));
              }
            }}
          >
            <div className={styles.marqueeTrack}>
              {[0, 1].map((dupIndex) => (
                <div
                  key={dupIndex}
                  className={styles.marqueeGroup}
                  aria-hidden={dupIndex === 1 ? true : undefined}
                  inert={dupIndex === 1 ? true : undefined}
                >
                  {items.map((item, index) => {
                    const employerLogoSrc = employers.find(
                      (emp) => emp.name.toLowerCase() === item.company.toLowerCase()
                    )?.logoSrc;
                    return (
                      <article
                        className={`${styles.card} ${styles.marqueeCard}`}
                        key={`${dupIndex}-${item.id}`}
                        data-tone={(index % 3) + 1}
                      >
                        <header className={styles.identity}>
                          <ReviewPortrait
                            key={`${dupIndex}-${item.id}:${item.portraitSrc}`}
                            item={item}
                          />
                          <div className={styles.person}>
                            <h3 className={styles.name}>{item.author}</h3>
                            <p className={styles.role}>{item.designation}</p>
                          </div>
                        </header>
                        <div className={styles.cardBody}>
                          <div className={styles.quoteWrap}>
                            <span className={styles.quoteMark} aria-hidden="true">
                              “
                            </span>
                            <blockquote className={styles.quote}>{item.quote}</blockquote>
                          </div>
                          {item.company && (
                            <footer
                              className={styles.employerFooter}
                              data-has-logo={Boolean(employerLogoSrc)}
                            >
                              {employerLogoSrc ? (
                                <span className={styles.footerLogoFrame}>
                                  <Image
                                    src={employerLogoSrc}
                                    alt={item.company}
                                    fill
                                    sizes="136px"
                                    className={styles.footerLogo}
                                  />
                                </span>
                              ) : (
                                <>
                                  <BriefcaseBusiness
                                    size={22}
                                    strokeWidth={1.6}
                                    aria-hidden="true"
                                  />
                                  <span className={styles.affiliationLabel}>
                                    {copy.demoCompanyLabel}
                                  </span>
                                  <span className={styles.company}>{item.company}</span>
                                </>
                              )}
                            </footer>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          {items.length > 1 && (
            <nav className={styles.mobileControls} aria-label={copy.paginationLabel}>
              <button
                type="button"
                className={styles.mobileArrow}
                onClick={() => goToMobileCard(activeMobileIndex - 1)}
                disabled={activeMobileIndex === 0}
                aria-label={copy.previous}
                aria-controls={viewportId}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <div className={styles.mobileDots} role="tablist" aria-label={copy.carouselLabel}>
                {items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeMobileIndex}
                    aria-label={copy.pageLabel(idx + 1, items.length)}
                    className={`${styles.mobileDot} ${idx === activeMobileIndex ? styles.mobileDotActive : ""}`}
                    onClick={() => goToMobileCard(idx)}
                  />
                ))}
              </div>
              <button
                type="button"
                className={styles.mobileArrow}
                onClick={() => goToMobileCard(activeMobileIndex + 1)}
                disabled={activeMobileIndex >= items.length - 1}
                aria-label={copy.next}
                aria-controls={viewportId}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      ) : (
        <>
          <div
            id={viewportId}
            className={styles.viewport}
            role="group"
            aria-roledescription="carousel"
            aria-label={copy.carouselLabel}
            tabIndex={totalPages > 1 ? 0 : undefined}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                move(-1);
              }
              if (event.key === "ArrowRight") {
                event.preventDefault();
                move(1);
              }
            }}
          >
            <div className={styles.cards}>
              {visibleItems.map((item, index) => (
                <article
                  className={styles.card}
                  key={item.id}
                  data-tone={((currentPage * pageSize + index) % 3) + 1}
                >
                  <header className={styles.identity}>
                    <ReviewPortrait key={`${item.id}:${item.portraitSrc}`} item={item} />
                    <div className={styles.person}>
                      <h3 className={styles.name}>{item.author}</h3>
                      <p className={styles.role}>{item.designation}</p>
                    </div>
                  </header>
                  <div className={styles.cardBody}>
                    <div className={styles.quoteWrap}>
                      <span className={styles.quoteMark} aria-hidden="true">
                        “
                      </span>
                      <blockquote className={styles.quote}>{item.quote}</blockquote>
                    </div>
                    {item.company && (
                      <footer className={styles.employerFooter}>
                        <BriefcaseBusiness size={22} strokeWidth={1.6} aria-hidden="true" />
                        <span className={styles.affiliationLabel}>{copy.companyLabel}</span>
                        <span className={styles.company}>{item.company}</span>
                      </footer>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
          <nav className={styles.pagination} aria-label={copy.paginationLabel}>
            <button
              type="button"
              className={styles.previous}
              onClick={() => move(-1)}
              disabled={currentPage === 0}
              aria-label={copy.previous}
              aria-controls={viewportId}
            >
              <ChevronLeft size={25} aria-hidden="true" />
            </button>
            <span
              className={styles.pageCount}
              role="status"
              aria-live="polite"
              aria-atomic="true"
              aria-label={copy.pageLabel(currentPage + 1, totalPages)}
            >
              {currentPage + 1} / {totalPages}
            </span>
            <button
              type="button"
              className={styles.next}
              onClick={() => move(1)}
              disabled={currentPage >= totalPages - 1}
              aria-label={copy.next}
              aria-controls={viewportId}
            >
              <ChevronRight size={25} aria-hidden="true" />
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
