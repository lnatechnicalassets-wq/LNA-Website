"use client";

import React, { useState, useEffect, useRef } from "react";
import type { Review, IrgpData } from "@/lib/content";
import { IrgpImpactSurface } from "./irgp-impact-surface";
import { IrgpOverviewCard } from "./irgp-overview-card";
import { IrgpGallery } from "./irgp-gallery";
import { IrgpGalleryLightbox } from "./irgp-gallery-lightbox";
import { ReviewsCarousel } from "./reviews-carousel";
import { IrgpOutcomesStrip } from "./irgp-outcomes-strip";
import { IrgpStoryModal } from "./irgp-story-modal";
import styles from "./reviews-section.module.css";

export interface ReviewsSectionProps {
  reviews: Review[];
  irgpData: IrgpData;
}

export function ReviewsSection({ reviews, irgpData }: ReviewsSectionProps) {
  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const [hasEntered, setHasEntered] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const data = irgpData;
  const verifiedReviews = reviews.filter(
    (review) =>
      review.published !== false &&
      !review.isPlaceholder &&
      review.provenance.class === "A" &&
      review.provenance.verified
  );
  const hasVerifiedOutcomes = data.outcomes.metrics.some(
    (metric) => metric.published && metric.isVerified && metric.provenance.verified
  );

  // Global listener to open IRGP Story Modal from Hero or external CTAs
  useEffect(() => {
    const handleOpen = () => setIsStoryModalOpen(true);
    window.addEventListener("lna:open-irgp-story", handleOpen);
    return () => window.removeEventListener("lna:open-irgp-story", handleOpen);
  }, []);

  const handleStoryModalChange = (open: boolean) => {
    setIsStoryModalOpen(open);
    if (!open && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("lna:close-irgp-story"));
    }
  };

  // One-time entrance animation trigger via IntersectionObserver
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (typeof window.matchMedia === "function") {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (mq.matches) {
        setHasEntered(true);
        setIsInView(true);
        return;
      }
    }

    if (typeof IntersectionObserver === "undefined") {
      setHasEntered(true);
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        setIsInView(entry.isIntersecting);
        if (entry.isIntersecting && !hasEntered) {
          setHasEntered(true);
        }
      },
      { threshold: 0.12 }
    );

    const currentEl = sectionRef.current;
    if (currentEl) {
      observer.observe(currentEl);
    }

    return () => {
      if (currentEl) {
        observer.unobserve(currentEl);
      }
    };
  }, [hasEntered]);

  const handleOpenPhoto = (index: number) => {
    setLightboxIndex(index);
    setIsLightboxOpen(true);
  };

  // Preserve the legacy implementation as a fallback when the gallery is incomplete.
  // The documented four-photo IRGP collection uses the approved responsive mosaic.
  if (data.gallery.length >= 4) {
    return (
      <IrgpImpactSurface
        data={data}
        verifiedReviews={verifiedReviews}
        sectionRef={sectionRef}
        hasEntered={hasEntered}
        isInView={isInView}
        isStoryModalOpen={isStoryModalOpen}
        onStoryModalChange={handleStoryModalChange}
        isLightboxOpen={isLightboxOpen}
        onLightboxChange={setIsLightboxOpen}
        lightboxIndex={lightboxIndex}
        onLightboxNavigate={setLightboxIndex}
        onOpenPhoto={handleOpenPhoto}
      />
    );
  }

  return (
    <section
      ref={sectionRef}
      id="reviews"
      aria-labelledby="reviews-heading"
      className="relative py-16 sm:py-24 lg:py-28 bg-[radial-gradient(ellipse_48%_52%_at_90%_12%,rgba(8,124,153,0.07),transparent_68%),radial-gradient(ellipse_44%_48%_at_10%_88%,rgba(246,192,92,0.07),transparent_65%),linear-gradient(180deg,#f8fbfb_0%,#f4f8f8_100%)] overflow-hidden scroll-mt-20 sm:scroll-mt-24"
    >
      {/* Background Ambience removed for clean Swiss-editorial surface */}

      <div className="relative lna-content lna-home-rail">
        {/* Section Header: Swiss Editorial Eyebrow + Serif Heading with Curved Underline + Description */}
        <div
          className={`mb-8 sm:mb-12 ${hasEntered ? styles.entered : ""}`}
          data-irgp-reveal="heading"
        >
          {/* Editorial Eyebrow */}
          <p className="inline-flex items-center gap-2.5 text-xs font-bold tracking-[0.16em] uppercase text-[#086477] font-sans mb-3">
            <span className="inline-block w-6 h-px bg-current" aria-hidden="true" />
            <span>Our Impact</span>
          </p>

          {/* Main heading in the shared editorial type system */}
          <h2
            id="reviews-heading"
            className="text-3xl sm:text-4xl lg:text-5xl font-bold font-sans text-[#172E35] leading-[1.15] tracking-tight mb-3"
          >
            Real Learning. <span className="text-[#086477]">Real Impact.</span>
          </h2>

          {/* Supporting Copy */}
          <p className="text-sm sm:text-base lg:text-lg text-text-secondary leading-relaxed max-w-2xl font-sans">
            Explore the Industry Readiness Graduate Program (IRGP) through its documented activities
            and program photographs.
          </p>
        </div>

        {/* Verified program record and documentary photography. */}
        <div
          className={`grid grid-cols-1 md:grid-cols-2 ${verifiedReviews.length ? "xl:grid-cols-12" : "xl:grid-cols-2 2xl:grid-cols-3"} gap-5 xl:gap-6 items-stretch mb-6 sm:mb-8`}
        >
          <div
            className={`w-full ${verifiedReviews.length ? "xl:col-span-4" : ""} flex flex-col min-w-0 min-h-[360px] sm:min-h-[400px] ${hasEntered ? styles.entered : ""}`}
            data-irgp-reveal="story"
          >
            <IrgpOverviewCard story={data.story} onExploreClick={() => setIsStoryModalOpen(true)} />
          </div>

          <div
            className={`w-full ${verifiedReviews.length ? "xl:col-span-4" : "2xl:col-span-2"} flex flex-col min-w-0 min-h-[360px] sm:min-h-[400px] ${hasEntered ? `${styles.entered} ${styles.later}` : ""}`}
            data-irgp-reveal="gallery"
          >
            <IrgpGallery items={data.gallery} onPhotoClick={handleOpenPhoto} />
          </div>

          {verifiedReviews.length > 0 && (
            <div
              className={`w-full md:col-span-2 xl:col-span-4 flex flex-col min-h-[360px] sm:min-h-[400px] ${hasEntered ? `${styles.entered} ${styles.latest}` : ""}`}
              data-irgp-reveal="voices"
            >
              <ReviewsCarousel
                reviews={verifiedReviews}
                isModalOpen={isStoryModalOpen}
                isLightboxOpen={isLightboxOpen}
                isInView={hasEntered && isInView}
              />
            </div>
          )}
        </div>

        {/* IRGP Program Outcomes Strip */}
        {hasVerifiedOutcomes && (
          <div
            className={`mb-6 sm:mb-8 ${hasEntered ? `${styles.entered} ${styles.latest}` : ""}`}
            data-irgp-reveal="outcomes"
          >
            <IrgpOutcomesStrip outcomes={data.outcomes} />
          </div>
        )}
      </div>

      {/* Gallery Lightbox Dialog */}
      <IrgpGalleryLightbox
        isOpen={isLightboxOpen}
        currentIndex={lightboxIndex}
        items={data.gallery}
        onClose={() => setIsLightboxOpen(false)}
        onNavigate={setLightboxIndex}
      />

      {/* IRGP Success Story Modal */}
      <IrgpStoryModal
        isOpen={isStoryModalOpen}
        onOpenChange={handleStoryModalChange}
        story={data.story}
        gallery={data.gallery}
        reviews={verifiedReviews}
        outcomes={data.outcomes}
      />
    </section>
  );
}
