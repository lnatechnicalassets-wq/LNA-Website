"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, Search } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { OfficialCompanyLogo } from "./company-logo";
import { useMentorQuickView } from "./mentor-quick-view-context";
import type { Mentor } from "@/lib/content";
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
import styles from "./homepage-mentor-editorial.module.css";

/** Keep the five MTO faces together on the initial frame if they are published. */
const flagshipOrder = [
  "mentor-syed-himyanuddin-ahmed",
  "mentor-mohammad-salekeen-ibrahim",
  "mentor-anubhab-rahman",
  "mentor-md-manik-hossain",
  "mentor-mir-hasib",
];

type DropdownOption = { value: string; label: string };

function EditorialSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeOption = options.find((item) => item.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={styles.dropdown} data-open={open || undefined}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={styles.dropdownTrigger}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{activeOption?.label}</span>
        <ChevronDown className={styles.dropdownChevron} aria-hidden="true" />
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className={styles.dropdownMenu}>
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  data-selected={selected || undefined}
                  className={styles.dropdownOption}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <span>{option.label}</span>
                  {selected && <Check size={14} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

type MentorTileProps = {
  mentor: Mentor;
  slot: number;
  current: boolean;
  onSelect: () => void;
};

function MentorTile({ mentor, slot, current, onSelect }: MentorTileProps) {
  const portrait = getMentorAvatar(mentor);
  const company = !current ? getMentorCompanyLogo(mentor) : null;
  return (
    <button
      type="button"
      onClick={onSelect}
      data-slot={slot}
      data-current={current || undefined}
      aria-label={current ? `View ${mentor.name}'s profile` : `Feature ${mentor.name}`}
      aria-pressed={current}
      className={styles.portraitCard}
    >
      <span className={styles.portraitArtwork} aria-hidden="true" />
      {company && (
        <span className={styles.sideLogo} aria-hidden="true">
          <OfficialCompanyLogo src={company.src} alt="" size="card" />
        </span>
      )}
      <Image
        src={portrait}
        alt=""
        fill
        sizes="(max-width: 680px) 50vw, (max-width: 1100px) 26vw, 28vw"
        className={styles.portraitImage}
        unoptimized={usesMentorMediaSource(portrait)}
        draggable={false}
      />
      <span className={styles.srOnly}>
        {mentor.name}, {mentor.role}
      </span>
    </button>
  );
}

function MentorIdentity({ mentor }: { mentor: Mentor }) {
  const company = getMentorCompanyLogo(mentor);
  return (
    <div className={styles.identity} key={mentor.id}>
      <div className={styles.identityText}>
        <strong>{mentor.name}</strong>
        <span>{mentor.role}</span>
      </div>
      <div className={styles.company}>
        {company ? (
          <OfficialCompanyLogo src={company.src} alt={company.alt} size="card" />
        ) : (
          <span>{mentor.organization}</span>
        )}
      </div>
    </div>
  );
}

export function HomepageMentorGallery({ mentors: source }: { mentors: Mentor[] }) {
  const { openQuickView, isQuickViewOpen } = useMentorQuickView();
  const [selectedId, setSelectedId] = useState<string>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [sortBy, setSortBy] = useState<MentorSortOption>("featured");
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [desktopAutoplay, setDesktopAutoplay] = useState(false);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [swiped, setSwiped] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const directoryRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);

  const mentors = useMemo(() => {
    const published = source.filter(
      (mentor) => mentor.published !== false && !mentor.isPlaceholder
    );
    const featured = flagshipOrder
      .map((id) => published.find((mentor) => mentor.id === id))
      .filter((mentor): mentor is Mentor => Boolean(mentor));
    const selectedIds = new Set(featured.map((mentor) => mentor.id));
    return [...featured, ...sortMentors(published.filter((mentor) => !selectedIds.has(mentor.id)))];
  }, [source]);

  const categories = useMemo(() => getMentorCategoriesWithCounts(mentors), [mentors]);
  const activeCategory = categories.some((item) => item.id === category) ? category : "all";
  const filtered = useMemo(() => {
    const matches = new Set(
      filterMentors(mentors, { query, category: activeCategory }).map((m) => m.id)
    );
    return mentors.filter((mentor) => matches.has(mentor.id));
  }, [mentors, query, activeCategory]);
  const selectedIndex = filtered.findIndex((mentor) => mentor.id === selectedId);
  const initialIndex = filtered.findIndex((mentor) => mentor.id === "mentor-anubhab-rahman");
  const index = selectedIndex >= 0 ? selectedIndex : Math.max(0, initialIndex);
  const active = filtered[index];
  const count = filtered.length;
  const offsets =
    count >= 5 ? [-2, -1, 0, 1, 2] : count >= 3 ? [-1, 0, 1] : count === 2 ? [0, 1] : [0];
  const wrap = (position: number) => (position + count) % count;

  function select(position: number, manual = true) {
    if (!count) return;
    if (manual) setHasNavigated(true);
    setSelectedId(filtered[wrap(position)].id);
  }

  useEffect(() => {
    if (!directoryOpen) return;
    const frame = window.requestAnimationFrame(() => {
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      directoryRef.current?.scrollIntoView?.({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [directoryOpen]);

  useEffect(() => {
    const element = stage.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio >= 0.2),
      { threshold: [0, 0.2, 0.6] }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(
      "(min-width: 681px) and (prefers-reduced-motion: no-preference)"
    );
    const sync = () => setDesktopAutoplay(media.matches);
    const syncPage = () => setPageVisible(!document.hidden);
    sync();
    syncPage();
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", syncPage);
    return () => {
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", syncPage);
    };
  }, []);

  useEffect(() => {
    if (
      !desktopAutoplay ||
      !pageVisible ||
      !inView ||
      count < 2 ||
      hovered ||
      focusWithin ||
      hasNavigated ||
      directoryOpen ||
      isQuickViewOpen ||
      query.trim() ||
      activeCategory !== "all"
    )
      return;
    const id = window.setTimeout(() => {
      setSelectedId(filtered[wrap(index + 1)].id);
    }, 7000);
    return () => window.clearTimeout(id);
  }, [
    desktopAutoplay,
    pageVisible,
    inView,
    count,
    hovered,
    focusWithin,
    hasNavigated,
    directoryOpen,
    isQuickViewOpen,
    query,
    activeCategory,
    index,
    filtered,
  ]);

  function finishSwipe(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || start.id !== event.pointerId || count < 2) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setSwiped(true);
      select(index + (dx < 0 ? 1 : -1));
      window.requestAnimationFrame(() => setSwiped(false));
    }
  }

  if (mentors.length === 0) {
    return (
      <section
        id="mentors"
        className={styles.section}
        aria-labelledby="home-mentor-editorial-title"
      >
        <p className={styles.empty}>Mentor profiles are currently unavailable.</p>
      </section>
    );
  }

  return (
    <section id="mentors" className={styles.section} aria-labelledby="home-mentor-editorial-title">
      <div className={styles.frame}>
        <header className={styles.header}>
          <span className={styles.headingRule} aria-hidden="true" />
          <h2 id="home-mentor-editorial-title" className={styles.title}>
            Meet the <em>mentors</em> who
            <br className={styles.desktopBreak} /> guide your journey.
          </h2>
          <div className={styles.filters}>
            <label className={styles.search}>
              <Search aria-hidden="true" />
              <span className={styles.srOnly}>Search mentors</span>
              <input
                type="search"
                placeholder="Search mentors"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelectedId(undefined);
                  setHasNavigated(true);
                }}
              />
            </label>
            <EditorialSelect
              label="Expertise"
              value={activeCategory}
              options={[
                { value: "all", label: "Expertise" },
                ...categories
                  .filter((item) => item.id !== "all")
                  .map((item) => ({
                    value: item.id,
                    label: `${item.name} (${item.count})`,
                  })),
              ]}
              onChange={(nextValue) => {
                setCategory(nextValue);
                setSelectedId(undefined);
                setHasNavigated(true);
              }}
            />
          </div>
        </header>

        {count > 0 && active ? (
          <>
            <div
              ref={stage}
              className={styles.stage}
              data-count={offsets.length}
              role="region"
              aria-roledescription="carousel"
              aria-label="Industry mentor showcase"
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onFocusCapture={() => setFocusWithin(true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
              }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                event.preventDefault();
                select(index + (event.key === "ArrowRight" ? 1 : -1));
              }}
              onPointerDown={(event) => {
                if (!event.isPrimary) return;
                gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
              }}
              onPointerUp={finishSwipe}
              onPointerCancel={() => {
                gesture.current = null;
              }}
            >
              <div className={styles.deck}>
                {offsets.map((offset) => {
                  const mentor = filtered[wrap(index + offset)];
                  return (
                    <MentorTile
                      key={mentor.id}
                      mentor={mentor}
                      slot={offset}
                      current={offset === 0}
                      onSelect={() => {
                        if (swiped) return;
                        if (offset === 0) openQuickView(mentor);
                        else select(index + offset);
                      }}
                    />
                  );
                })}
                <div className={styles.desktopIdentity}>
                  <MentorIdentity mentor={active} />
                </div>
              </div>
            </div>
            <div className={styles.mobileIdentity}>
              <MentorIdentity mentor={active} />
            </div>
            <div className={styles.carouselFooter}>
              <div className={styles.navigation}>
                <button
                  type="button"
                  onClick={() => select(index - 1)}
                  disabled={count < 2}
                  aria-label="Previous mentor"
                >
                  <ArrowLeft aria-hidden="true" />
                </button>
                <p
                  aria-live={desktopAutoplay && !hasNavigated ? "off" : "polite"}
                  className={styles.counter}
                >
                  <strong>{String(index + 1).padStart(2, "0")}</strong> /{" "}
                  {String(count).padStart(2, "0")}
                </p>
                <button
                  type="button"
                  onClick={() => select(index + 1)}
                  disabled={count < 2}
                  aria-label="Next mentor"
                >
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDirectoryOpen((open) => !open)}
                aria-expanded={directoryOpen}
                aria-controls="home-mentor-editorial-directory"
                className={styles.viewAll}
              >
                {directoryOpen ? "Close mentor directory" : "View all mentors"}
                <ArrowUpRight aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <p role="status" className={styles.empty}>
            No mentors match your search. Try another name or expertise.
          </p>
        )}

        {directoryOpen && (
          <div id="home-mentor-editorial-directory" ref={directoryRef} className={styles.directory}>
            <div className={styles.directoryHeader}>
              <h3>Explore our mentors</h3>
              <EditorialSelect
                label="Sort mentors"
                value={sortBy}
                options={MENTOR_SORT_OPTIONS.map((item) => ({
                  value: item.id,
                  label: item.label,
                }))}
                onChange={(nextValue) => setSortBy(nextValue as MentorSortOption)}
              />
            </div>
            <div className={styles.directoryGrid}>
              {sortMentors(filtered, sortBy).map((mentor) => {
                const company = getMentorCompanyLogo(mentor);
                return (
                  <button
                    type="button"
                    key={mentor.id}
                    className={styles.directoryCard}
                    onClick={() => openQuickView(mentor)}
                    aria-label={`View profile for ${mentor.name}`}
                  >
                    <div className={styles.directoryMedia}>
                      <span className={styles.directoryPortrait}>
                        <Image
                          src={getMentorAvatar(mentor)}
                          alt=""
                          fill
                          sizes="(max-width: 680px) 90vw, (max-width: 1024px) 45vw, 320px"
                          unoptimized={usesMentorMediaSource(getMentorAvatar(mentor))}
                        />
                      </span>
                      {company && (
                        <span className={styles.directoryLogo}>
                          <OfficialCompanyLogo src={company.src} alt={company.alt} size="card" />
                        </span>
                      )}
                    </div>
                    <div className={styles.directoryBody}>
                      <span className={styles.directoryName}>
                        <strong>{mentor.name}</strong>
                        <small>{mentor.role}</small>
                      </span>
                      <div className={styles.directoryBottom}>
                        <span className={styles.directoryOrg}>{mentor.organization}</span>
                        <span className={styles.directoryAction} aria-hidden="true">
                          <span>Profile</span>
                          <ArrowUpRight />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
