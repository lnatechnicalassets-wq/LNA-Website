"use client";

import Image from "next/image";
import { ArrowUpRight, CheckCircle2, Expand } from "lucide-react";
import type { IrgpGalleryItem, IrgpStory } from "@/lib/content";
import styles from "./irgp-impact-mosaic.module.css";

interface IrgpImpactMosaicProps {
  story: IrgpStory;
  gallery: IrgpGalleryItem[];
  onOpenStory: () => void;
  onOpenPhoto: (index: number) => void;
}

function PhotoTile({
  item,
  index,
  total,
  onOpen,
  slot,
}: {
  item: IrgpGalleryItem;
  index: number;
  total: number;
  onOpen: (index: number) => void;
  slot: string;
}) {
  return (
    <button
      type="button"
      className={`${styles.photoTile} ${slot}`}
      onClick={() => onOpen(index)}
      aria-label={`Open photo ${index + 1} of ${total}: ${item.category}`}
    >
      <Image
        src={item.src}
        alt={item.alt}
        fill
        sizes="(max-width: 620px) 46vw, (max-width: 960px) 45vw, 24vw"
        className={styles.tileImage}
      />
      <span className={styles.photoShade} aria-hidden="true" />
      <span className={styles.expand} aria-hidden="true">
        <Expand size={17} strokeWidth={2} />
      </span>
      <span className={styles.tileTitle}>{item.category}</span>
    </button>
  );
}

export function IrgpImpactMosaic({
  story,
  gallery,
  onOpenStory,
  onOpenPhoto,
}: IrgpImpactMosaicProps) {
  const [cover, ...photos] = gallery;
  const statusLabel = /completed/i.test(story.status) ? "Completed" : story.status;

  if (!cover) return null;

  return (
    <div role="region" aria-label="IRGP Program Photo Gallery" className={styles.mosaic}>
      <article className={styles.feature}>
        <button
          type="button"
          className={styles.coverButton}
          onClick={() => onOpenPhoto(0)}
          aria-label={`Open photo 1 of ${gallery.length}: ${cover.category}`}
        >
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            sizes="(max-width: 960px) 96vw, 48vw"
            className={styles.coverImage}
          />
          <span className={styles.coverShade} aria-hidden="true" />
        </button>
        <span className={styles.srOnly}>{cover.category}</span>
        <div className={styles.featureCaption}>
          <div className={styles.captionText}>
            <span className={styles.srOnly}>{story.badge}</span>
            <h3>
              IRGP in <em>action.</em>
            </h3>
            <p>{story.title}</p>
          </div>
          <button
            type="button"
            className={styles.storyLink}
            onClick={onOpenStory}
            aria-label={`Explore details of ${story.title}`}
          >
            Explore IRGP <ArrowUpRight aria-hidden="true" size={17} />
          </button>
        </div>
      </article>

      {photos[0] && (
        <PhotoTile
          item={photos[0]}
          index={1}
          total={gallery.length}
          onOpen={onOpenPhoto}
          slot={styles.recruitment}
        />
      )}

      <div className={styles.batchCard} aria-label={`${story.batch}, ${story.period}, ${story.status}`}>
        <span className={styles.batchFacet} aria-hidden="true" />
        <div className={styles.batchTop}>
          <div>
            <strong>{story.batch}</strong>
            <span>{story.period}</span>
          </div>
          <svg viewBox="0 0 42 42" aria-hidden="true" fill="none" className={styles.calendar}>
            <rect x="5" y="8" width="31" height="29" rx="3" stroke="currentColor" strokeWidth="2.5" />
            <path d="M5 17h31M13 4v9M28 4v9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path d="m13 26 5 5 11-11" stroke="#B7EFCE" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <span className={styles.completed}>
          <CheckCircle2 aria-hidden="true" size={20} strokeWidth={2.1} />
          {statusLabel}
        </span>
        <span className={styles.srOnly}>{story.status}</span>
      </div>

      {photos[1] && (
        <PhotoTile
          item={photos[1]}
          index={2}
          total={gallery.length}
          onOpen={onOpenPhoto}
          slot={styles.interviews}
        />
      )}
      {photos[2] && (
        <PhotoTile
          item={photos[2]}
          index={3}
          total={gallery.length}
          onOpen={onOpenPhoto}
          slot={styles.collaboration}
        />
      )}

      {photos.slice(3).length > 0 && (
        <div className={styles.extraGallery}>
          {photos.slice(3).map((item, offset) => (
            <PhotoTile
              key={item.id}
              item={item}
              index={offset + 4}
              total={gallery.length}
              onOpen={onOpenPhoto}
              slot={styles.extraTile}
            />
          ))}
        </div>
      )}
    </div>
  );
}
