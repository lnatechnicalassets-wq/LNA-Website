"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { Internship } from "@/lib/content";
import { internshipMessage as t } from "@/lib/content/internship";
import { InternshipCard } from "./internship-card";
import { InternshipDetailsModal } from "./internship-details-modal";
import styles from "./internships-section.module.css";

export interface InternshipsSectionProps {
  internships: Internship[];
}

interface Drag {
  pointerId: number;
  startX: number;
  startY: number;
  stride: number;
  initialOffset: number;
  moved: boolean;
}

const AUTO_ADVANCE_MS = 4000;
const wrap = (index: number, count: number) => ((index % count) + count) % count;

export function InternshipsSection({ internships }: InternshipsSectionProps) {
  const [position, setPosition] = useState(0);
  const [{ offset, progress }, setDragOffset] = useState({ offset: 0, progress: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPointerDown, setIsPointerDown] = useState(false);
  const [hasCardFocus, setHasCardFocus] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);
  const activeAction = useRef<HTMLButtonElement>(null);
  const total = internships.length;

  const canMove = total > 1;
  const autoplay = canMove && !autoplayPaused && !prefersReducedMotion;
  const isRotating = autoplay && isInView && !isPointerDown && !hasCardFocus && !isModalOpen;

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!preference) return;
    const updatePreference = () => setPrefersReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting));
    observer.observe(section);
    return () => observer.disconnect();
  }, [canMove]);

  useEffect(() => {
    if (!isRotating) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setPosition((current) => current + 1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isRotating, position]);

  if (!total) return null;

  const activeIndex = wrap(position, total);
  const slots = canMove ? [-3, -2, -1, 0, 1, 2, 3] : [0];
  const step = (direction: number) => setPosition((current) => current + direction);

  const goTo = (index: number) => {
    setPosition((current) => {
      const forward = wrap(index - current, total);
      return current + (forward > total / 2 ? forward - total : forward);
    });
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!canMove || !event.isPrimary || event.button !== 0) return;

    const track = event.currentTarget;
    const centeredSlot = track.querySelector<HTMLElement>('[data-slot="0"]');
    if (!centeredSlot) return;

    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const trackBounds = track.getBoundingClientRect();
    const slotBounds = centeredSlot.getBoundingClientRect();
    const stride = centeredSlot.offsetWidth + gap;
    if (!stride) return;

    suppressClick.current = false;
    setIsPointerDown(true);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      stride,
      initialOffset:
        slotBounds.left + slotBounds.width / 2 - (trackBounds.left + trackBounds.width / 2),
      moved: false,
    };
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const distance = event.clientX - gesture.startX;
    if (!gesture.moved) {
      if (
        Math.abs(distance) < 8 ||
        Math.abs(distance) <= Math.abs(event.clientY - gesture.startY)
      ) {
        return;
      }
      gesture.moved = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setIsDragging(true);
    }

    const offset = Math.max(
      -gesture.stride,
      Math.min(gesture.stride, gesture.initialOffset + distance)
    );
    setDragOffset({ offset, progress: offset / gesture.stride });
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>, allowNavigation: boolean) => {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    drag.current = null;
    setIsPointerDown(false);
    setIsDragging(false);
    setDragOffset({ offset: 0, progress: 0 });

    const distance = event.clientX - gesture.startX;
    const projectedOffset = gesture.initialOffset + distance;
    if (allowNavigation && gesture.moved && Math.abs(projectedOffset) >= 40) {
      step(projectedOffset < 0 ? 1 : -1);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="internships"
      aria-labelledby="internships-heading"
      className={styles.section}
    >
      <div className="lna-content">
        <div className={styles.header}>
          <div>
            <p className={styles.eyebrow}>{t("eyebrow")}</p>
            <h2 className={styles.title} id="internships-heading">
              {t("heading")}
            </h2>
            <p className={styles.intro}>{t("intro")}</p>
          </div>

          {canMove && (
            <div className={styles.controls}>
              <button type="button" onClick={() => step(-1)} aria-label={t("previous")}>
                <ArrowLeft aria-hidden="true" />
              </button>
              <span aria-live={isRotating ? "off" : "polite"} aria-atomic="true">
                {activeIndex + 1} / {total}
              </span>
              <button type="button" onClick={() => step(1)} aria-label={t("next")}>
                <ArrowRight aria-hidden="true" />
              </button>
              {!prefersReducedMotion && (
                <button
                  type="button"
                  onClick={() => setAutoplayPaused((paused) => !paused)}
                  aria-label={t(autoplayPaused ? "play" : "pause")}
                >
                  {autoplayPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                </button>
              )}
            </div>
          )}
        </div>

        <div
          className={styles.track}
          data-dragging={isDragging}
          data-loop={canMove}
          onFocusCapture={(event) => setHasCardFocus(event.target.matches(":focus-visible"))}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setHasCardFocus(false);
          }}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={(event) => finishDrag(event, true)}
          onPointerCancel={(event) => finishDrag(event, false)}
          onLostPointerCapture={(event) => {
            if (event.target === event.currentTarget) finishDrag(event, false);
          }}
          onPointerLeave={(event) => {
            if (!drag.current?.moved) finishDrag(event, false);
          }}
          onClickCapture={(event) => {
            // Native activation remains available to the keyboard and to ordinary taps.
            if (suppressClick.current && event.detail > 0) {
              event.preventDefault();
              event.stopPropagation();
              suppressClick.current = false;
            }
          }}
        >
          <div
            className={styles.rail}
            style={{ "--position": position, "--drag-offset": `${offset}px` } as CSSProperties}
          >
            {slots.map((slot) => {
              const location = position + slot;
              const index = wrap(location, total);
              const internship = internships[index];

              return (
                <div
                  key={`${location}:${internship.id}`}
                  className={styles.slot}
                  data-active={slot === 0}
                  data-slot={slot}
                  data-emphasized={slot === Math.round(-progress)}
                  aria-hidden={slot !== 0 || undefined}
                  style={
                    {
                      "--location": location,
                    } as CSSProperties
                  }
                >
                  <InternshipCard
                    internship={internship}
                    position={index + 1}
                    focusable={slot === 0}
                    actionRef={slot === 0 ? activeAction : undefined}
                    onSelect={() => {
                      setPosition(location);
                      setIsModalOpen(true);
                    }}
                    onNavigate={canMove ? step : undefined}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {canMove && (
          <div className={styles.footer}>
            <p>{t("browseHint")}</p>
            <div className={styles.markers} aria-label={t("pagination")}>
              {internships.map((internship, index) => (
                <button
                  key={internship.id}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`${t("goTo")} ${index + 1}`}
                  aria-current={activeIndex === index ? "true" : undefined}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <InternshipDetailsModal
        internship={internships[activeIndex]}
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          activeAction.current?.focus({ preventScroll: true });
        }}
        internships={internships}
        currentIndex={activeIndex}
        onNavigate={goTo}
      />
    </section>
  );
}
