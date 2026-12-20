"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Expand } from "lucide-react";
import type { IrgpGalleryItem, IrgpStory } from "@/lib/content";
import styles from "./irgp-impact-mosaic.module.css";

interface IrgpImpactMosaicProps {
  story: IrgpStory;
  gallery: IrgpGalleryItem[];
  onOpenPhoto: (index: number) => void;
}

type ShutterPhase = "idle" | "closing" | "opening";

function PhotoTile({
  item,
  index,
  total,
  onOpen,
  slot,
  shutterPhase,
}: {
  item: IrgpGalleryItem;
  index: number;
  total: number;
  onOpen: (index: number) => void;
  slot: string;
  shutterPhase: ShutterPhase;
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
      <span className={styles.shutter} data-phase={shutterPhase} aria-hidden="true" />
      <span className={styles.expand} aria-hidden="true">
        <Expand size={17} strokeWidth={2} />
      </span>
      <span className={styles.tileTitle}>{item.category}</span>
    </button>
  );
}

const SHUTTER_INTERVAL_MS = 3800;
const SHUTTER_CLOSE_MS = 270;
const SHUTTER_OPEN_MS = 320;

export function IrgpImpactMosaic({ story, gallery, onOpenPhoto }: IrgpImpactMosaicProps) {
  const [cover, ...photos] = gallery;
  const statusLabel = /completed/i.test(story.status) ? "Completed" : story.status;

  const [slotPhotoIndices, setSlotPhotoIndices] = useState<[number, number, number]>([0, 1, 2]);
  const [slotPhases, setSlotPhases] = useState<[ShutterPhase, ShutterPhase, ShutterPhase]>([
    "idle",
    "idle",
    "idle",
  ]);
  const [isPaused, setIsPaused] = useState(false);
  const nextSlotRef = useRef(0);

  useEffect(() => {
    if (photos.length <= 3 || isPaused) return;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let closeTimer: number | undefined;
    let openTimer: number | undefined;

    const intervalId = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      const slot = nextSlotRef.current % 3;
      nextSlotRef.current = (slot + 1) % 3;

      setSlotPhases((prev) => {
        const next: [ShutterPhase, ShutterPhase, ShutterPhase] = [...prev];
        next[slot] = "closing";
        return next;
      });

      closeTimer = window.setTimeout(() => {
        setSlotPhotoIndices((prev) => {
          const next: [number, number, number] = [...prev];
          const otherA = prev[(slot + 1) % 3];
          const otherB = prev[(slot + 2) % 3];
          let candidate = (prev[slot] + 3) % photos.length;
          if (candidate === otherA || candidate === otherB) {
            for (let step = 1; step < photos.length; step++) {
              const alt = (prev[slot] + step) % photos.length;
              if (alt !== prev[slot] && alt !== otherA && alt !== otherB) {
                candidate = alt;
                break;
              }
            }
          }
          next[slot] = candidate;
          return next;
        });

        setSlotPhases((prev) => {
          const next: [ShutterPhase, ShutterPhase, ShutterPhase] = [...prev];
          next[slot] = "opening";
          return next;
        });

        openTimer = window.setTimeout(() => {
          setSlotPhases((prev) => {
            const next: [ShutterPhase, ShutterPhase, ShutterPhase] = [...prev];
            next[slot] = "idle";
            return next;
          });
        }, SHUTTER_OPEN_MS);
      }, SHUTTER_CLOSE_MS);
    }, SHUTTER_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      if (closeTimer !== undefined) window.clearTimeout(closeTimer);
      if (openTimer !== undefined) window.clearTimeout(openTimer);
    };
  }, [photos.length, isPaused]);

  if (!cover) return null;

  const tileConfigs = [
    { slotIndex: 0, slotClass: styles.recruitment },
    { slotIndex: 1, slotClass: styles.interviews },
    { slotIndex: 2, slotClass: styles.collaboration },
  ] as const;

  return (
    <div
      role="region"
      aria-label="IRGP Program Photo Gallery"
      className={styles.mosaic}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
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
          <Link
            href="/courses/irgp"
            prefetch={false}
            className={styles.storyLink}
            aria-label={`Explore details of ${story.title}`}
          >
            Explore IRGP <ArrowUpRight aria-hidden="true" size={17} />
          </Link>
        </div>
      </article>

      {photos[slotPhotoIndices[0]] && (
        <PhotoTile
          item={photos[slotPhotoIndices[0]]}
          index={slotPhotoIndices[0] + 1}
          total={gallery.length}
          onOpen={onOpenPhoto}
          slot={tileConfigs[0].slotClass}
          shutterPhase={slotPhases[0]}
        />
      )}

      <div
        className={styles.batchCard}
        aria-label={`${story.batch}, ${story.period}, ${story.status}`}
      >
        <span className={styles.batchFacet} aria-hidden="true" />
        <div className={styles.batchTop}>
          <div>
            <strong>{story.batch}</strong>
            <span>{story.period}</span>
          </div>
          <svg viewBox="0 0 42 42" aria-hidden="true" fill="none" className={styles.calendar}>
            <rect
              x="5"
              y="8"
              width="31"
              height="29"
              rx="3"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path
              d="M5 17h31M13 4v9M28 4v9"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="m13 26 5 5 11-11"
              stroke="#B7EFCE"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <span className={styles.completed}>
          <CheckCircle2 aria-hidden="true" size={20} strokeWidth={2.1} />
          {statusLabel}
        </span>
        <span className={styles.srOnly}>{story.status}</span>
      </div>

      {tileConfigs.slice(1).map(({ slotIndex, slotClass }) => {
        const photoIdx = slotPhotoIndices[slotIndex];
        const item = photos[photoIdx];
        if (!item) return null;
        return (
          <PhotoTile
            key={slotIndex}
            item={item}
            index={photoIdx + 1}
            total={gallery.length}
            onOpen={onOpenPhoto}
            slot={slotClass}
            shutterPhase={slotPhases[slotIndex]}
          />
        );
      })}
    </div>
  );
}
