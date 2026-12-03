"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Search } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { OfficialCompanyLogo } from "@/components/home/company-logo";
import { useMentorQuickView } from "@/components/home/mentor-quick-view-context";
import type { Mentor } from "@/lib/content";
import { homepageMentorGalleryCopy as copy } from "@/lib/content/homepage-mentor-gallery";
import { usesMentorMediaSource } from "@/lib/mentor-media";
import {
  filterMentors,
  getMentorAvatar,
  getMentorCategoriesWithCounts,
  getMentorCompanyLogo,
  MENTOR_SORT_OPTIONS,
  sortMentors,
  type MentorSortOption,
} from "@/lib/mentors";
import styles from "./homepage-mentor-gallery.module.css";

function Portrait({ mentor, sizes }: { mentor: Mentor; sizes: string }) {
  const src = getMentorAvatar(mentor);
  return (
    <Image
      src={src}
      alt=""
      fill
      draggable={false}
      unoptimized={usesMentorMediaSource(src)}
      sizes={sizes}
    />
  );
}

function MentorEmployer({ mentor }: { mentor: Mentor }) {
  const [logoFailed, setLogoFailed] = useState(false);
  const logo = getMentorCompanyLogo(mentor);
  const checkLogo = useCallback((element: HTMLDivElement | null) => {
    const image = element?.querySelector("img");
    if (image?.complete && !image.naturalWidth) setLogoFailed(true);
  }, []);

  if (!logo || logoFailed) {
    return <p className={styles.organization}>{mentor.organization}</p>;
  }

  return (
    <div ref={checkLogo} className={styles.employerLogo} onErrorCapture={() => setLogoFailed(true)}>
      <OfficialCompanyLogo src={logo.src} alt={mentor.organization} size="modal" />
    </div>
  );
}

export function HomepageMentorGallery({ mentors: source }: { mentors: Mentor[] }) {
  const [selected, setSelected] = useState<string>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState<MentorSortOption>("featured");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [autoplayAllowed, setAutoplayAllowed] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const carousel = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const { openQuickView, isQuickViewOpen } = useMentorQuickView();

  const mentors = sortMentors(
    source.filter((mentor) => mentor.published !== false && !mentor.isPlaceholder)
  );
  const count = mentors.length;
  useEffect(() => {
    const element = carousel.current;
    if (
      !element ||
      count < 2 ||
      !window.matchMedia ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const autoplay = window.matchMedia(
      "(width > 39em) and (prefers-reduced-motion: no-preference)"
    );
    const syncAutoplay = () => setAutoplayAllowed(autoplay.matches);
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncAutoplay();
    syncVisibility();
    autoplay.addEventListener("change", syncAutoplay);
    document.addEventListener("visibilitychange", syncVisibility);

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.intersectionRatio >= 0.2),
      { threshold: 0.2 }
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      autoplay.removeEventListener("change", syncAutoplay);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [count]);

  if (count === 0) {
    return (
      <section id="mentors" className={styles.section} aria-labelledby="home-mentor-gallery-title">
        <h2 id="home-mentor-gallery-title" className={styles.title}>
          {copy.title}
        </h2>
        <p>{copy.unavailable}</p>
      </section>
    );
  }
  const index = Math.max(
    mentors.findIndex((mentor) => mentor.id === selected),
    0
  );
  const active = mentors[index];
  const playing =
    autoplayAllowed &&
    inView &&
    pageVisible &&
    !hasNavigated &&
    !keyboardFocus &&
    !detailsOpen &&
    !directoryOpen &&
    !isQuickViewOpen;
  const wrap = (position: number) => (position + count) % count;
  function go(position: number, manual = true) {
    if (manual) setHasNavigated(true);
    const mentor = mentors[wrap(position)];
    if (mentor.id === active.id) return;
    setDetailsOpen(false);
    setSelected(mentor.id);
  }
  const previews = Array.from({ length: Math.min(count, 4) }, (_, offset) => wrap(index + offset));
  const categories = getMentorCategoriesWithCounts(mentors);
  const results = sortMentors(filterMentors(mentors, { query, category }), sortBy);

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || count < 2) return;
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function finishSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      go(index + (dx < 0 ? 1 : -1));
    }
  }

  return (
    <section id="mentors" className={styles.section} aria-labelledby="home-mentor-gallery-title">
      <div className={styles.frame}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h2 id="home-mentor-gallery-title" className={styles.title}>
            {copy.title}
          </h2>
        </header>
        <div
          aria-label={copy.label}
          aria-roledescription="carousel"
          role="region"
          className={styles.carousel}
          ref={carousel}
          onFocus={(event) => {
            setKeyboardFocus(event.target.matches(":focus-visible"));
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocus(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            go(index + (event.key === "ArrowRight" ? 1 : -1));
          }}
        >
          <div className={styles.stage}>
            <div className={styles.feature}>
              <div className={styles.photoFrame}>
                <div
                  className={styles.photo}
                  onPointerDown={startSwipe}
                  onPointerUp={finishSwipe}
                  onPointerCancel={() => {
                    gesture.current = null;
                  }}
                  onLostPointerCapture={() => {
                    gesture.current = null;
                  }}
                >
                  <div className={styles.image} key={active.id}>
                    <Portrait mentor={active} sizes="(max-width: 45rem) 90vw, 30vw" />
                  </div>
                </div>
                <div className={styles.badge} aria-hidden="true">
                  <strong>{copy.number(index + 1)}</strong>
                  <span>{copy.number(count)}</span>
                </div>
              </div>
              <div className={styles.profile}>
                <div key={active.id} className={styles.credentials}>
                  <h3>{active.name}</h3>
                  <p className={styles.role}>{active.role}</p>
                  <MentorEmployer mentor={active} />
                  <p className={styles.bio}>{active.bio}</p>
                  {!!active.expertise?.length && (
                    <div className={styles.expertise}>
                      <p>{copy.expertise}</p>
                      <ul>
                        {active.expertise.slice(0, 4).map((tag) => (
                          <li key={tag}>{tag}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                <details
                  key={`details-${active.id}`}
                  className={styles.more}
                  onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
                >
                  <summary>{copy.more}</summary>
                  <p>{active.bio}</p>
                  {!!active.careerHistory?.length && (
                    <ul>
                      {active.careerHistory.map(({ company, role }, index) => (
                        <li key={`${company}-${index}`}>
                          {role ? `${role}, ${company}` : company}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    aria-label={copy.profileLabel(active.name)}
                    className={styles.profileButton}
                    onClick={() => openQuickView(active)}
                  >
                    {copy.profile} <ArrowUpRight aria-hidden="true" />
                  </button>
                </details>
              </div>
            </div>
            {count > 1 && autoplayAllowed && (
              <div className={styles.progress} aria-hidden="true">
                {!hasNavigated && (
                  <span
                    key={active.id}
                    data-playing={playing}
                    onAnimationEnd={() => {
                      if (playing) go(index + 1, false);
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {count > 1 && (
            <div className={styles.toolbar}>
              <div className={styles.thumbnails}>
                {previews.map((position, slot) => {
                  const mentor = mentors[position];
                  return (
                    <button
                      key={slot}
                      type="button"
                      aria-current={position === index ? "true" : undefined}
                      aria-label={copy.select(mentor.name)}
                      onClick={() => go(position)}
                    >
                      <span className={styles.thumbImage}>
                        <Portrait mentor={mentor} sizes="64px" />
                      </span>
                      <span className={styles.thumbNumber}>{copy.number(position + 1)}</span>
                      <span className={styles.thumbName}>{mentor.name}</span>
                      <span className={styles.shortName}>{mentor.name.split(" ")[0]}</span>
                      <span className={styles.thumbRole}>{mentor.organization}</span>
                    </button>
                  );
                })}
              </div>
              <div className={styles.arrows}>
                <button type="button" aria-label={copy.previous} onClick={() => go(index - 1)}>
                  <ArrowLeft aria-hidden="true" />
                </button>
                <p
                  aria-live={playing ? "off" : "polite"}
                  aria-atomic="true"
                  className={styles.position}
                >
                  <span className="sr-only">{active.name} </span>
                  {copy.position(index, count)}
                </p>
                <button type="button" aria-label={copy.next} onClick={() => go(index + 1)}>
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        <details
          id="home-mentor-directory"
          className={styles.directory}
          onToggle={(event) => setDirectoryOpen(event.currentTarget.open)}
        >
          <summary>
            <span className={styles.show}>{copy.all(count)}</span>
            <span className={styles.hide}>{copy.hide}</span>
            <ChevronDown aria-hidden="true" />
          </summary>
          <div className={styles.filters}>
            <label className={styles.search}>
              <Search aria-hidden="true" />
              <span className="sr-only">{copy.search}</span>
              <input
                type="search"
                placeholder={copy.search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label className={styles.select}>
              <span>{copy.category}</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.select}>
              <span>{copy.sort}</span>
              <select
                value={sortBy}
                onChange={(event) => {
                  const choice = MENTOR_SORT_OPTIONS.find(
                    (option) => option.id === event.target.value
                  );
                  if (choice) setSortBy(choice.id);
                }}
              >
                {MENTOR_SORT_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {directoryOpen &&
            (results.length ? (
              <ul>
                {results.map((mentor) => (
                  <li key={mentor.id}>
                    <button
                      type="button"
                      aria-label={copy.profileLabel(mentor.name)}
                      onClick={() => openQuickView(mentor)}
                    >
                      <span className={styles.directoryPortrait}>
                        <Portrait mentor={mentor} sizes="(max-width: 39em) 72px, 96px" />
                      </span>
                      <span className={styles.directoryName}>
                        {mentor.name}
                        <small>{mentor.organization}</small>
                      </span>
                      <ArrowUpRight aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">{copy.noMatch}</p>
            ))}
        </details>
      </div>
    </section>
  );
}
