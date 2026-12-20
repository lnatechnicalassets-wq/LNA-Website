"use client";

import type { RefObject } from "react";
import type { Review, IrgpData } from "@/lib/content";
import { IrgpImpactMosaic } from "./irgp-impact-mosaic";
import { IrgpGalleryLightbox } from "./irgp-gallery-lightbox";
import { IrgpStoryModal } from "./irgp-story-modal";
import { ReviewsCarousel } from "./reviews-carousel";
import { IrgpOutcomesStrip } from "./irgp-outcomes-strip";
import styles from "./irgp-impact-surface.module.css";

interface IrgpImpactSurfaceProps {
  data: IrgpData;
  verifiedReviews: Review[];
  sectionRef: RefObject<HTMLElement | null>;
  hasEntered: boolean;
  isInView: boolean;
  isStoryModalOpen: boolean;
  onStoryModalChange: (open: boolean) => void;
  isLightboxOpen: boolean;
  onLightboxChange: (open: boolean) => void;
  lightboxIndex: number;
  onLightboxNavigate: (index: number) => void;
  onOpenPhoto: (index: number) => void;
}

export function IrgpImpactSurface({
  data,
  verifiedReviews,
  sectionRef,
  hasEntered,
  isInView,
  isStoryModalOpen,
  onStoryModalChange,
  isLightboxOpen,
  onLightboxChange,
  lightboxIndex,
  onLightboxNavigate,
  onOpenPhoto,
}: IrgpImpactSurfaceProps) {
  const hasVerifiedOutcomes = data.outcomes.metrics.some(
    (metric) => metric.published && metric.isVerified && metric.provenance.verified
  );

  return (
    <section
      id="reviews"
      ref={sectionRef}
      aria-labelledby="reviews-heading"
      className={styles.section}
    >
      <div className={`lna-home-rail ${styles.inner}`}>
        <header
          className={`${styles.heading} ${hasEntered ? styles.entered : ""}`}
          data-irgp-reveal="heading"
        >
          <span className={styles.headingRule} aria-hidden="true" />
          <span className={styles.visuallyHidden}>Our Impact</span>
          <h2 id="reviews-heading" className={styles.title}>
            <span>Real learning.</span>{" "}
            <span>
              Real <em>impact.</em>
            </span>
          </h2>
          <p className={styles.visuallyHidden}>
            Explore the Industry Readiness Graduate Program (IRGP) through its documented activities
            and program photographs.
          </p>
        </header>

        <div className={hasEntered ? styles.entered : ""} data-irgp-reveal="gallery">
          <IrgpImpactMosaic
            story={data.story}
            gallery={data.gallery}
            onOpenStory={() => onStoryModalChange(true)}
            onOpenPhoto={onOpenPhoto}
          />
        </div>

        {verifiedReviews.length > 0 && (
          <div className={styles.reviewsPanel} data-irgp-reveal="voices">
            <ReviewsCarousel
              reviews={verifiedReviews}
              isModalOpen={isStoryModalOpen}
              isLightboxOpen={isLightboxOpen}
              isInView={hasEntered && isInView}
            />
          </div>
        )}

        {hasVerifiedOutcomes && (
          <div className={styles.outcomes} data-irgp-reveal="outcomes">
            <IrgpOutcomesStrip outcomes={data.outcomes} />
          </div>
        )}
      </div>

      <IrgpGalleryLightbox
        isOpen={isLightboxOpen}
        currentIndex={lightboxIndex}
        items={data.gallery}
        onClose={() => onLightboxChange(false)}
        onNavigate={onLightboxNavigate}
      />
      <IrgpStoryModal
        isOpen={isStoryModalOpen}
        onOpenChange={onStoryModalChange}
        story={data.story}
        gallery={data.gallery}
        reviews={verifiedReviews}
        outcomes={data.outcomes}
      />
    </section>
  );
}
