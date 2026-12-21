"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import styles from "./about-page.module.css";

const APPROACH_PILLARS = [
  {
    number: "01",
    title: "Practical learning",
    description:
      "Build practical skills through focused training, guided exercises and applied tasks.",
  },
  {
    number: "02",
    title: "Professional guidance",
    description:
      "Learn from industry perspectives, structured mentorship and constructive feedback.",
  },
  {
    number: "03",
    title: "Career preparation",
    description:
      "Develop workplace communication and interview readiness, with screening-based pathways to pursue internships and job opportunities.",
  },
] as const;

const DECK_PHOTOS = [
  {
    src: "/images/irgp/aiub-interview-3.jpeg",
    alt: "Graduates participating in real-time practice interviews during the IRGP assessment drive",
    caption: "IRGP · Real-time interviews",
  },
  {
    src: "/images/irgp/aiub-booth-2.jpeg",
    alt: "Students submitting CVs and engaging with coordinators at the IRGP recruitment booth",
    caption: "IRGP · Recruitment drive",
  },
  {
    src: "/images/irgp/aiub-discussion-4.jpeg",
    alt: "Academic and industry leaders in strategic dialogue during the IRGP partnership panel",
    caption: "IRGP · Executive collaboration",
  },
  {
    src: "/images/irgp/aiub-classroom-1.jpeg",
    alt: "Lead Nation Academy facilitators and students during an IRGP training session",
    caption: "IRGP · Learning in practice",
  },
] as const;

const DISMISS_THRESHOLD_PX = 65;
const FLY_OFF_MS = 260;

export function AboutApproachSection() {
  const [topIndex, setTopIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dismissDir, setDismissDir] = useState<-1 | 1 | 0>(0);
  const dragStartRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const dismissTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  const triggerStep = (direction: -1 | 1) => {
    if (dismissDir !== 0) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDragOffset({ x: 0, y: 0 });
      setTopIndex((prev) => (prev + direction + DECK_PHOTOS.length) % DECK_PHOTOS.length);
      return;
    }
    setDismissDir(direction);
    dismissTimerRef.current = window.setTimeout(() => {
      setTopIndex((prev) => (prev + direction + DECK_PHOTOS.length) % DECK_PHOTOS.length);
      setDismissDir(0);
      setDragOffset({ x: 0, y: 0 });
    }, FLY_OFF_MS);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || dismissDir !== 0) return;
    dragStartRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId || dismissDir !== 0) return;
    setDragOffset({
      x: event.clientX - start.x,
      y: (event.clientY - start.y) * 0.35,
    });
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    dragStartRef.current = null;
    setIsDragging(false);

    const dx = event.clientX - start.x;
    if (Math.abs(dx) >= DISMISS_THRESHOLD_PX) {
      triggerStep(dx >= 0 ? 1 : -1);
    } else if (Math.abs(dx) < 6 && Math.abs(event.clientY - start.y) < 6) {
      triggerStep(1);
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      triggerStep(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      triggerStep(-1);
    }
  };

  const topPhoto = DECK_PHOTOS[topIndex];
  const nextPhoto = DECK_PHOTOS[(topIndex + 1) % DECK_PHOTOS.length];

  const topCardStyle =
    dismissDir !== 0
      ? {
          transform: `translate3d(${dismissDir * 240}px, -14px, 0) rotate(${dismissDir * 8}deg) scale(0.95)`,
          opacity: 0,
        }
      : isDragging
        ? {
            transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.03}deg)`,
          }
        : undefined;

  return (
    <section
      id="learning-approach"
      className={styles.approachSection}
      aria-labelledby="about-approach-heading"
    >
      <div className={styles.container}>
        <div className={styles.approachGrid}>
          <figure className={styles.approachMedia}>
            <div
              className={styles.approachFrameWrap}
              role="region"
              aria-label="IRGP programme photo deck, drag or press arrow keys to view next photo"
              tabIndex={0}
              onKeyDown={onKeyDown}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
            >
              <span className={styles.approachBackdrop} aria-hidden="true" />

              {/* Underlying card revealed as the top card is dragged away */}
              <div
                className={styles.approachFrameUnder}
                data-rising={dismissDir !== 0 || undefined}
                aria-hidden="true"
              >
                <Image
                  src={nextPhoto.src}
                  alt=""
                  fill
                  sizes="(max-width: 959px) 100vw, 46vw"
                  className={styles.approachImage}
                  draggable={false}
                />
              </div>

              {/* Interactive top card */}
              <div
                key={topPhoto.src}
                className={styles.approachFrame}
                data-dragging={isDragging || undefined}
                data-dismissing={dismissDir !== 0 || undefined}
                style={topCardStyle}
              >
                <Image
                  src={topPhoto.src}
                  alt={topPhoto.alt}
                  fill
                  sizes="(max-width: 959px) 100vw, 46vw"
                  className={styles.approachImage}
                  draggable={false}
                />
              </div>
            </div>
            <div className={styles.approachCaptionRow}>
              <figcaption className={styles.approachCaption}>{topPhoto.caption}</figcaption>
              <div
                className={styles.approachDeckControls}
                role="group"
                aria-label="Photo deck navigation"
              >
                <button
                  type="button"
                  onClick={() => triggerStep(-1)}
                  className={styles.approachDeckBtn}
                  aria-label="Previous photo"
                >
                  <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <span className={styles.approachCounter} aria-live="polite">
                  {String(topIndex + 1).padStart(2, "0")} /{" "}
                  {String(DECK_PHOTOS.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => triggerStep(1)}
                  className={styles.approachDeckBtn}
                  aria-label="Next photo"
                >
                  <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </figure>

          <div>
            <span className={styles.ruleTeal} aria-hidden="true" />
            <p className={styles.eyebrow}>THE LNA APPROACH</p>
            <h2 id="about-approach-heading" className={styles.sectionTitle}>
              Learning that moves <em className={styles.emAccent}>you forward.</em>
            </h2>

            <ol className={styles.approachList}>
              {APPROACH_PILLARS.map((pillar) => (
                <li key={pillar.number} className={styles.approachRow}>
                  <span className={styles.approachNumber}>{pillar.number}</span>
                  <div className={styles.approachBody}>
                    <h3 className={styles.approachRowTitle}>{pillar.title}</h3>
                    <p className={styles.approachRowCopy}>{pillar.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
