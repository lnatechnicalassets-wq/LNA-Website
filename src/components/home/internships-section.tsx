"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Internship } from "@/lib/content";
import { internshipMessage as t } from "@/lib/content/internship";
import { Reveal } from "@/components/ui/reveal";
import { InternshipCard } from "./internship-card";
import { InternshipDetailsModal } from "./internship-details-modal";
import styles from "./internships-section.module.css";

export interface InternshipsSectionProps {
  internships: Internship[];
}

const GAP = 20;
const MIN_CARD = 530;
const INTERVAL = 4000;
const COVER = 300;
const SLIDE = 600;
const REVEAL = 1050;

export function InternshipsSection({ internships }: InternshipsSectionProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [visible, setVisible] = useState(1);
  const [width, setWidth] = useState(0);
  const [slot, setSlot] = useState(1);
  const [moving, setMoving] = useState(false);
  const [exiting, setExiting] = useState<number | null>(null);
  const [entering, setEntering] = useState<number | null>(null);
  const [initialReveal, setInitialReveal] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [arrivalReady, setArrivalReady] = useState(
    () => typeof document === "undefined" || !document.documentElement.dataset.lnaSectionArrival
  );
  const [pageVisible, setPageVisible] = useState(true);
  const [cycle, setCycle] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const slotRef = useRef(1);
  const visibleRef = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedMotion = useRef(false);
  const revealedOnce = useRef(false);
  const touchStart = useRef<number | null>(null);

  const later = (callback: () => void, delay: number) => {
    const timer = setTimeout(callback, delay);
    timers.current.push(timer);
  };

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      if (revealTimer.current) clearTimeout(revealTimer.current);
    },
    []
  );

  useEffect(() => {
    reducedMotion.current =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => {
      const nextWidth = viewport.clientWidth;
      if (!nextWidth) return;
      const count = Math.min(
        internships.length,
        4,
        Math.max(1, Math.floor((nextWidth + GAP) / (MIN_CARD + GAP)))
      );
      setWidth(nextWidth);
      if (count !== visibleRef.current) {
        timers.current.forEach(clearTimeout);
        timers.current = [];
        busyRef.current = false;
        visibleRef.current = count;
        slotRef.current = count;
        setVisible(count);
        setSlot(count);
        setMoving(false);
        setExiting(null);
        setEntering(null);
      }
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(viewport);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [internships.length]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const beginReveal = () => {
      if (
        revealedOnce.current ||
        reducedMotion.current ||
        document.documentElement.dataset.lnaSectionArrival
      )
        return;
      revealedOnce.current = true;
      setInitialReveal(true);
      revealTimer.current = setTimeout(
        () => setInitialReveal(false),
        REVEAL + (visibleRef.current - 1) * 150 + 180
      );
    };
    const arrivalVisible = () => {
      const bounds = viewport.getBoundingClientRect();
      if (
        bounds.height > 0 &&
        Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0) >=
          bounds.height * 0.45
      )
        beginReveal();
    };
    window.addEventListener("lna:section-arrival-visible", arrivalVisible);
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      beginReveal();
      return () => window.removeEventListener("lna:section-arrival-visible", arrivalVisible);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        const cardsVisible = entry.isIntersecting && entry.intersectionRatio >= 0.45;
        setInView(cardsVisible);
        if (cardsVisible) beginReveal();
      },
      { threshold: [0, 0.45] }
    );
    observer.observe(viewport);
    return () => {
      observer.disconnect();
      window.removeEventListener("lna:section-arrival-visible", arrivalVisible);
    };
  }, []);

  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    const ready = () => setArrivalReady(true);
    window.addEventListener("lna:section-arrival-visible", ready);
    if (!document.documentElement.dataset.lnaSectionArrival) ready();
    return () => window.removeEventListener("lna:section-arrival-visible", ready);
  }, []);

  const move = useCallback(
    (direction: -1 | 1) => {
      if (busyRef.current || internships.length < 2 || !width) return;
      busyRef.current = true;
      setCycle((value) => value + 1);
      const current = slotRef.current;
      const count = visibleRef.current;
      const outgoing = direction === 1 ? current : current + count - 1;
      const incoming = direction === 1 ? current + count : current - 1;
      const instant = reducedMotion.current;
      if (!instant) setExiting(outgoing);
      later(
        () => {
          if (!instant) setEntering(incoming);
          setMoving(true);
          slotRef.current = current + direction;
          setSlot(slotRef.current);
          later(
            () => {
              setExiting(null);
              const currentSlot = slotRef.current;
              const normalized =
                currentSlot < count
                  ? currentSlot + internships.length
                  : currentSlot >= count + internships.length
                    ? currentSlot - internships.length
                    : currentSlot;
              if (normalized !== currentSlot) {
                setMoving(false);
                slotRef.current = normalized;
                setSlot(normalized);
              }
              later(
                () => {
                  setEntering(null);
                  busyRef.current = false;
                },
                instant ? 0 : REVEAL - SLIDE
              );
            },
            instant ? 0 : SLIDE
          );
        },
        instant ? 0 : COVER
      );
    },
    [internships.length, width]
  );

  useEffect(() => {
    if (
      !inView ||
      !arrivalReady ||
      paused ||
      !pageVisible ||
      isModalOpen ||
      internships.length < 2 ||
      !width ||
      reducedMotion.current
    )
      return;
    const timer = setInterval(() => move(1), INTERVAL);
    return () => clearInterval(timer);
  }, [
    cycle,
    inView,
    arrivalReady,
    paused,
    pageVisible,
    isModalOpen,
    internships.length,
    width,
    move,
  ]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!isModalOpen && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  };

  if (!internships.length) return null;
  const cardWidth = width ? (width - GAP * (visible - 1)) / visible : 0;
  const extended = width
    ? [...internships.slice(-visible), ...internships, ...internships.slice(0, visible)]
    : internships;

  return (
    <section
      id="internships"
      aria-labelledby="internships-heading"
      className={styles.section}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <Reveal className="lna-content lna-home-rail" variant="internships">
        <div className={styles.headingRow} data-reveal-item>
          <div className={styles.header}>
            <span className={styles.headingRule} aria-hidden="true" />
            <h2 className={styles.title} id="internships-heading">
              {(() => {
                const words = t("heading").trim().split(/\s+/);
                const last = words.pop();
                return (
                  <>
                    {words.length > 0 ? `${words.join(" ")} ` : ""}
                    {last ? <em>{last}</em> : null}
                  </>
                );
              })()}
            </h2>
            <p className={styles.intro}>{t("intro")}</p>
          </div>
          {internships.length > 1 && (
            <div className={styles.controls} role="group" aria-label={t("pagination")}>
              <button
                type="button"
                aria-label={t("previous")}
                onClick={() => move(-1)}
                className={styles.arrow}
              >
                <ArrowLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t("next")}
                onClick={() => move(1)}
                className={styles.arrow}
              >
                <ArrowRight aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        <div
          className={styles.carousel}
          role="region"
          aria-roledescription="carousel"
          aria-label={t("heading")}
          tabIndex={0}
          onTouchStart={(event) => {
            touchStart.current = event.touches[0]?.clientX ?? null;
            setPaused(true);
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            const end = event.changedTouches[0]?.clientX;
            if (start !== null && end !== undefined && Math.abs(start - end) > 45)
              move(end < start ? 1 : -1);
            touchStart.current = null;
            later(() => setPaused(false), 2500);
          }}
          data-reveal-item
        >
          <div ref={viewportRef} className={styles.viewport}>
            <ul
              className={styles.rail}
              aria-label={t("heading")}
              style={
                {
                  "--card-width": cardWidth ? cardWidth + "px" : "100%",
                  "--offset": width ? -slot * (cardWidth + GAP) + "px" : "0px",
                } as CSSProperties
              }
              data-moving={moving}
            >
              {extended.map((internship, physicalIndex) => {
                const logicalIndex = width
                  ? (((physicalIndex - visible) % internships.length) + internships.length) %
                    internships.length
                  : physicalIndex;
                const shown = width
                  ? physicalIndex >= slot && physicalIndex < slot + visible
                  : physicalIndex === 0;
                const incoming = physicalIndex === entering;
                return (
                  <li
                    key={internship.id + "-" + physicalIndex}
                    className={styles.railItem}
                    aria-hidden={!shown}
                    inert={!shown}
                    style={
                      {
                        "--stagger":
                          initialReveal && shown ? (physicalIndex - slot) * 150 + "ms" : "0ms",
                      } as CSSProperties
                    }
                  >
                    <InternshipCard
                      internship={internship}
                      phase={
                        physicalIndex === exiting
                          ? "exit"
                          : incoming || (initialReveal && shown)
                            ? "enter"
                            : undefined
                      }
                      onSelect={() => {
                        setSelectedIndex(logicalIndex);
                        setIsModalOpen(true);
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Reveal>
      <InternshipDetailsModal
        internship={internships[selectedIndex]}
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const card = Array.from(
            viewportRef.current?.querySelectorAll<HTMLElement>("[data-internship-id]") ?? []
          ).find(
            (item) =>
              item.dataset.internshipId === internships[selectedIndex]?.id &&
              !item.closest("[aria-hidden='true']")
          );
          card?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
        }}
        internships={internships}
        currentIndex={selectedIndex}
        onNavigate={setSelectedIndex}
      />
    </section>
  );
}
