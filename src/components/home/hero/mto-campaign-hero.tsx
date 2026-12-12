"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";
import { LoadingIndicator } from "@/components/ui/loading-state";
import type { MtoCampaign } from "@/lib/content/mto-campaign";
import styles from "./mto-campaign-hero.module.css";

export function MtoCampaignHero({
  campaign,
  framing,
  className,
}: {
  campaign: MtoCampaign;
  framing: Record<string, { width: number; height: number; offset: number; center: number }>;
  className?: string;
}) {
  const [selection, setSelection] = useState({ active: 0, requested: 0, previous: -1, turn: 0 });
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);
  const [stageVisible, setStageVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [loadedPortraits, setLoadedPortraits] = useState<number[]>([]);
  const [failedPortraits, setFailedPortraits] = useState<number[]>([]);
  const [settledThumbnails, setSettledThumbnails] = useState<number[]>([]);
  const [loadedLogos, setLoadedLogos] = useState<string[]>([]);
  const [backdropLoaded, setBackdropLoaded] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [compactMentor, setCompactMentor] = useState(false);
  const [mobilePaused, setMobilePaused] = useState(false);
  const [touchActive, setTouchActive] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const { mentors } = campaign;
  const { active: activeIndex, requested: requestedIndex, previous: previousIndex } = selection;
  const mentor = mentors[activeIndex];
  const nextIndex = (activeIndex + 1) % mentors.length;
  const firstSettled = loadedPortraits.includes(0) || failedPortraits.includes(0);
  const waitingForPortrait = requestedIndex !== activeIndex;
  const rotating =
    pageVisible && stageVisible && !keyboardFocused && !reducedMotion && !compactMentor;

  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 899px)");
    if (!query) return;
    const sync = () => setCompactMentor(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (
      preference?.matches ||
      document.documentElement.dataset.lnaOpeningReveal === "started" ||
      document.documentElement.dataset.lnaOpening === "done" ||
      !document.getElementById("lna-opening-screen")
    ) {
      const frame = window.requestAnimationFrame(() => setRevealed(true));
      return () => window.cancelAnimationFrame(frame);
    }

    const reveal = () => setRevealed(true);
    window.addEventListener("lna:opening-reveal", reveal, { once: true });
    const fallback = window.setTimeout(reveal, 2200);
    return () => {
      window.removeEventListener("lna:opening-reveal", reveal);
      window.clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncVisibility = () => setPageVisible(!document.hidden);
    const syncMotion = () => setReducedMotion(preference?.matches ?? false);
    syncVisibility();
    syncMotion();
    document.addEventListener("visibilitychange", syncVisibility);
    preference?.addEventListener("change", syncMotion);

    const observer =
      typeof IntersectionObserver === "undefined"
        ? undefined
        : new IntersectionObserver(
            ([entry]) =>
              setStageVisible(
                entry.isIntersecting &&
                  (!window.matchMedia?.("(max-width: 899px)").matches ||
                    entry.intersectionRatio >= 0.65)
              ),
            { threshold: [0, 0.65] }
          );
    if (stage.current && observer) observer.observe(stage.current);
    if (!observer) setStageVisible(true);

    return () => {
      observer?.disconnect();
      preference?.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  const selectMentor = useCallback(
    (index: number) => {
      const ready = loadedPortraits.includes(index) || failedPortraits.includes(index);
      setSelection((current) =>
        ready && index !== current.active
          ? { active: index, requested: index, previous: current.active, turn: current.turn + 1 }
          : { ...current, requested: index, turn: current.turn + 1 }
      );
    },
    [loadedPortraits, failedPortraits]
  );

  useEffect(() => {
    if (
      !compactMentor ||
      !pageVisible ||
      !stageVisible ||
      !revealed ||
      reducedMotion ||
      mobilePaused ||
      touchActive ||
      keyboardFocused ||
      !firstSettled ||
      waitingForPortrait
    )
      return;

    const timer = window.setTimeout(() => selectMentor(nextIndex), 7000);
    return () => window.clearTimeout(timer);
  }, [
    compactMentor,
    pageVisible,
    stageVisible,
    revealed,
    reducedMotion,
    mobilePaused,
    touchActive,
    keyboardFocused,
    firstSettled,
    waitingForPortrait,
    nextIndex,
    selectMentor,
  ]);

  function settlePortrait(index: number, loaded: boolean) {
    const setSettled = loaded ? setLoadedPortraits : setFailedPortraits;
    setSettled((current) => (current.includes(index) ? current : [...current, index]));
    setSelection((current) =>
      current.requested === index && current.active !== index
        ? { active: index, requested: index, previous: current.active, turn: current.turn + 1 }
        : current
    );
  }

  function settleThumbnail(index: number) {
    setSettledThumbnails((current) => (current.includes(index) ? current : [...current, index]));
  }

  return (
    <section
      className={[styles.hero, className].filter(Boolean).join(" ")}
      aria-label={campaign.program}
      data-revealed={revealed}
    >
      <div className={styles.tealBackdrop} aria-hidden="true">
        <Image src={campaign.tealBackdrop} alt="" fill unoptimized sizes="100vw" loading="eager" />
      </div>
      <div className={styles.backdrop} aria-hidden="true">
        <Image
          src={campaign.building}
          alt=""
          fill
          unoptimized
          sizes="100vw"
          fetchPriority="high"
          loading="eager"
          data-loaded={backdropLoaded}
          onLoad={() => setBackdropLoaded(true)}
        />
      </div>
      <div className={styles.copy}>
        <p className={styles.program}>{campaign.program}</p>
        <h1 id="mto-hero-title" className={styles.title}>
          {[campaign.headline, campaign.emphasis].map((line, row) => (
            <Fragment key={line}>
              {row > 0 && " "}
              <span className={row === 0 ? styles.headline : styles.emphasis}>
                {line.split(" ").map((word, index) => (
                  <Fragment key={index}>
                    {index > 0 && " "}
                    <span
                      className={styles.word}
                      style={{ "--word": index + row * 4 } as CSSProperties}
                    >
                      <span>{word}</span>
                    </span>
                  </Fragment>
                ))}
              </span>
            </Fragment>
          ))}
        </h1>
        <p className={styles.visitHighlight}>
          <strong>{campaign.visits}</strong>
        </p>
        <ol className={styles.stages}>
          {campaign.stages.map((stage, index) => (
            <li key={stage}>
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              {stage}
            </li>
          ))}
        </ol>
        <p className={styles.facts}>
          <strong>{campaign.sessionCount}</strong> {campaign.sessionDuration}
        </p>
        <div className={styles.actions}>
          <Link className={styles.enroll} href={campaign.enroll.href} prefetch={false}>
            {campaign.enroll.label} <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link className={styles.curriculum} href={campaign.curriculum.href} prefetch={false}>
            {campaign.curriculum.label} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div
        ref={stage}
        className={styles.stage}
        style={{ "--mobile-facets": `url("${campaign.tealBackdrop}")` } as CSSProperties}
        role="group"
        aria-roledescription="carousel"
        aria-label={campaign.carouselLabel}
        onFocus={(event) => {
          setKeyboardFocused(event.target.matches(":focus-visible"));
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocused(false);
        }}
        onTouchStart={(event) => {
          if (compactMentor) setTouchActive(true);
          const touch = event.touches[0];
          if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          if (compactMentor) setTouchActive(false);
          const start = touchStart.current;
          touchStart.current = null;
          const touch = event.changedTouches[0];
          if (!start || !touch) return;
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
            selectMentor((activeIndex + (dx < 0 ? 1 : -1) + mentors.length) % mentors.length);
          }
        }}
        onTouchCancel={() => {
          touchStart.current = null;
          setTouchActive(false);
        }}
      >
        <div className={styles.portraits} aria-hidden="true">
          <div className={styles.mobileArchitecture}>
            <Image
              src={campaign.building}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 899px) 640px, 1px"
              loading="eager"
            />
          </div>
          {mentors.map((profile, index) => {
            if (
              index !== activeIndex &&
              index !== requestedIndex &&
              index !== previousIndex &&
              (!rotating || !firstSettled || index !== nextIndex)
            )
              return null;
            if (failedPortraits.includes(index)) return null;
            const frame = framing[profile.id];

            return (
              <div
                key={profile.id}
                className={styles.portrait}
                data-active={index === activeIndex}
                data-loaded={loadedPortraits.includes(index)}
                data-entered={previousIndex !== -1}
                style={
                  frame &&
                  ({
                    "--portrait-width": frame.width / 6.4,
                    "--portrait-height": frame.height / 6.4,
                    "--portrait-offset": frame.offset / 6.4,
                    "--portrait-center": `${frame.center}%`,
                  } as CSSProperties)
                }
              >
                <div className={styles.portraitFrame}>
                  <Image
                    src={profile.portrait}
                    alt=""
                    fill
                    unoptimized
                    sizes="(max-width: 899px) 400px, 680px"
                    data-active={index === activeIndex}
                    fetchPriority={
                      index === 0 && !firstSettled
                        ? "high"
                        : waitingForPortrait && index === requestedIndex
                          ? "auto"
                          : "low"
                    }
                    loading={
                      index === nextIndex && index !== requestedIndex && index !== activeIndex
                        ? "lazy"
                        : "eager"
                    }
                    onLoad={() => settlePortrait(index, true)}
                    onError={() => settlePortrait(index, false)}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div
          className={styles.profile}
          aria-live={
            rotating || (compactMentor && !mobilePaused && !reducedMotion) ? "off" : "polite"
          }
        >
          <p className={styles.mentorLabel}>{campaign.mentorLabel}</p>
          <div className={styles.details} key={mentor.id} data-entered={previousIndex !== -1}>
            <h2>{mentor.name}</h2>
            <p className={styles.role}>{mentor.role}</p>
            <p className={styles.organization}>{mentor.organization}</p>
            {mentor.logo && (
              <span
                className={styles.logo}
                data-loaded={loadedLogos.includes(mentor.logo.src)}
                data-framed={mentor.logo.src.includes("/images/brand/") || undefined}
                data-wide={mentor.logo.width / mentor.logo.height >= 2 || undefined}
              >
                {firstSettled && (
                  <Image
                    src={mentor.logo.src}
                    alt=""
                    width={mentor.logo.width}
                    height={mentor.logo.height}
                    fetchPriority="low"
                    unoptimized
                    onLoad={(event) => {
                      const src = event.currentTarget.getAttribute("src");
                      if (src)
                        setLoadedLogos((current) =>
                          current.includes(src) ? current : [...current, src]
                        );
                    }}
                  />
                )}
              </span>
            )}
          </div>
          <div className={styles.mobileFlow}>
            <span className={styles.mobileCounter} aria-hidden="true">
              {String(activeIndex + 1).padStart(2, "0")} / {String(mentors.length).padStart(2, "0")}
            </span>
            <div className={styles.mobileButtons}>
              {!reducedMotion && (
                <button
                  type="button"
                  className={styles.mobilePause}
                  data-mobile-pause
                  aria-label={mobilePaused ? campaign.play : campaign.pause}
                  onClick={() => setMobilePaused((paused) => !paused)}
                >
                  {mobilePaused ? (
                    <Play size={16} aria-hidden="true" />
                  ) : (
                    <Pause size={16} aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                className={styles.mobileNext}
                disabled={waitingForPortrait || !firstSettled}
                onClick={() => selectMentor(nextIndex)}
              >
                {campaign.nextMentor} <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className={styles.controls}>
          <div className={styles.thumbnails}>
            {mentors.map((profile, index) => (
              <button
                key={profile.id}
                type="button"
                className={styles.pick}
                aria-label={`${campaign.mentorButton} ${profile.name}`}
                aria-pressed={index === activeIndex}
                aria-busy={waitingForPortrait && index === requestedIndex ? true : undefined}
                data-thumbnail-ready={settledThumbnails.includes(index)}
                onClick={() => selectMentor(index)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  const direction = event.key === "ArrowRight" ? 1 : -1;
                  const next = (index + direction + mentors.length) % mentors.length;
                  event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
                }}
              >
                {(firstSettled || index === 0) && (
                  <Image
                    src={profile.thumbnail}
                    alt=""
                    width={44}
                    height={44}
                    unoptimized
                    loading="lazy"
                    fetchPriority="low"
                    onLoad={() => settleThumbnail(index)}
                    onError={() => settleThumbnail(index)}
                  />
                )}
                {index === activeIndex && (
                  <span
                    key={selection.turn}
                    aria-hidden="true"
                    className={styles.progress}
                    data-running={firstSettled && rotating && !waitingForPortrait}
                    onAnimationEnd={() => {
                      if (
                        firstSettled &&
                        rotating &&
                        !waitingForPortrait &&
                        !document.hidden &&
                        !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
                      ) {
                        selectMentor(nextIndex);
                      }
                    }}
                  />
                )}
                {waitingForPortrait && index === requestedIndex && (
                  <span className={styles.waiting} aria-hidden="true">
                    <LoadingIndicator />
                  </span>
                )}
                <span className={styles.thumbnailName} aria-hidden="true">
                  {profile.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <Link className={styles.mobileMentorsLink} href={campaign.viewMentors.href}>
        {campaign.viewMentors.label} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
