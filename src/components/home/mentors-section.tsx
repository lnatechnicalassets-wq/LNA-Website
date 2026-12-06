"use client";

import React, { useState, useMemo, useSyncExternalStore } from "react";
import {
  Users,
  Briefcase,
  Layers,
  Cpu,
  PenTool,
  BarChart3,
  UserCheck,
  Search,
  ArrowRight,
  TrendingUp,
  X,
  MessageSquare,
  Rocket,
  Landmark,
  ArrowUpDown,
  ChevronDown,
} from "lucide-react";
import type { Mentor } from "@/lib/content";
import {
  MENTOR_SORT_OPTIONS,
  filterMentors,
  getMentorCategoriesWithCounts,
  sortMentors,
  type MentorSortOption,
} from "@/lib/mentors";
import {
  defaultMentorShowcaseLayout,
  mentorShowcaseCopy,
  mentorShowcaseLayouts,
  type MentorShowcaseLayout,
} from "@/lib/content/mentor-showcase";
import { MentorShowcase } from "./mentor-showcase";
import styles from "./mentor-showcase.module.css";
import { MentorCarousel } from "./mentor-carousel";

export interface MentorsSectionProps {
  mentors: Mentor[];
  initialMentorId?: string;
}

function subscribeToNavigation(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

function isDesignPreview() {
  return new URLSearchParams(window.location.search).get("mentor-preview") === "1";
}

function getCategoryIcon(
  categoryId: string
): React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> {
  switch (categoryId) {
    case "all":
      return Users;
    case "Leadership & Career":
    case "Business & Leadership":
      return Briefcase;
    case "Operations & Management":
    case "HR & Operations":
      return Layers;
    case "Marketing & Sales":
    case "Marketing & Growth":
      return BarChart3;
    case "Communication & Influence":
      return MessageSquare;
    case "Entrepreneurship & Strategy":
      return Rocket;
    case "Technology & AI":
      return Cpu;
    case "Financial Analysis":
    case "Finance & Banking":
      return Landmark;
    case "Design & UX":
      return PenTool;
    default:
      return UserCheck;
  }
}

export function MentorsSection({ mentors, initialMentorId }: MentorsSectionProps) {
  const showPreview = useSyncExternalStore(subscribeToNavigation, isDesignPreview, () => false);
  const [previewLayout, setPreviewLayout] = useState(defaultMentorShowcaseLayout);
  const layout = showPreview ? previewLayout : defaultMentorShowcaseLayout;
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<MentorSortOption>("featured");
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);

  const publishedMentors = useMemo(() => mentors.filter((m) => m.published !== false), [mentors]);

  // Dynamic non-zero category tabs derived strictly from actual mentor records
  const categories = useMemo(
    () => getMentorCategoriesWithCounts(publishedMentors),
    [publishedMentors]
  );

  // Fall back to "all" if active category is no longer present in dataset
  const activeCategory = useMemo(() => {
    if (selectedCategory === "all") return "all";
    return categories.some((c) => c.id === selectedCategory) ? selectedCategory : "all";
  }, [categories, selectedCategory]);

  // Combined category filter, keyword search, and explicit sorting
  const filteredMentors = useMemo(() => {
    const filtered = filterMentors(publishedMentors, {
      category: activeCategory,
      query: searchQuery,
    });
    return sortMentors(filtered, sortBy);
  }, [publishedMentors, activeCategory, searchQuery, sortBy]);

  const handleFindMentor = () => {
    const inputEl = document.getElementById("mentor-search-input");
    if (inputEl instanceof HTMLInputElement) {
      inputEl.focus();
      if (typeof inputEl.scrollIntoView === "function") {
        inputEl.scrollIntoView({ block: "center" });
      }
    }
  };

  const handleClearFilters = () => {
    setSelectedCategory("all");
    setSearchQuery("");
  };

  const introduction = (
    <div className={styles.intro}>
      {/* Eyebrow */}
      <div className="flex items-center gap-3 mb-4">
        <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-text-primary">
          Our Mentors
        </span>
        <span className="w-10 h-px bg-[var(--border-strong)]" />
      </div>

      {/* Serif Heading */}
      <h2 id="mentors-heading" className={`${styles.heading} font-serif`}>
        Meet Our <br className={styles.legacyBreak} />
        Mentors
      </h2>

      {/* Description */}
      <p className="mt-4 sm:mt-5 text-sm sm:text-base text-text-secondary leading-relaxed max-w-sm">
        Learn from a curated group of senior leaders, practitioners, and executives who&apos;ve
        built and scaled impactful organizations across industries.
      </p>

      {/* Three Highlights with Thin Dividers */}
      <div
        className={`${styles.legacyExtras} mt-8 pt-6 border-t border-[var(--border-default)] grid grid-cols-3 gap-2 sm:gap-2.5 max-w-[340px]`}
      >
        {/* Highlight 1 */}
        <div className="flex flex-col gap-2">
          <Users className="h-5 w-5 text-primary" />
          <span className="text-xs font-semibold text-text-primary leading-snug">
            Industry Experts
          </span>
        </div>

        {/* Highlight 2 */}
        <div className="flex flex-col gap-2 pl-2 border-l border-[var(--border-default)]">
          <Layers className="h-5 w-5 text-primary" />
          <span className="text-xs font-semibold text-text-primary leading-snug">
            Real-World Experience
          </span>
        </div>

        {/* Highlight 3 */}
        <div className="flex flex-col gap-2 pl-2 border-l border-[var(--border-default)]">
          <TrendingUp className="h-5 w-5 text-primary" />
          <span className="text-xs font-semibold text-text-primary leading-snug">
            Global Perspective
          </span>
        </div>
      </div>

      {/* Find a Mentor Action Button */}
      <div className={`${styles.legacyExtras} mt-8`}>
        <button
          type="button"
          onClick={handleFindMentor}
          className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-primary hover:bg-[var(--primary-700)] text-white text-xs sm:text-sm font-semibold shadow-md transition-all duration-300 hover:shadow-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
        >
          <Search className="h-4 w-4" />
          <span>Find a Mentor</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <section
      id="mentors"
      aria-labelledby="mentors-heading"
      className={styles.section}
      data-layout={layout}
    >
      <div className={styles.frame}>
        {showPreview && (
          <label className={styles.preview}>
            <span>{mentorShowcaseCopy.preview}</span>
            <select
              value={layout}
              onChange={(event) => setPreviewLayout(event.target.value as MentorShowcaseLayout)}
            >
              {mentorShowcaseLayouts.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {layout !== "current" && introduction}
        <div className={styles.toolbar}>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
            {/* Category Pills (Derived Dynamically from Non-Zero Categories) */}
            <div
              className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto lg:overflow-visible lg:flex-wrap pb-2 lg:pb-0 scrollbar-none max-w-full min-w-0 scroll-smooth"
              role="tablist"
              aria-label="Filter mentors by category"
            >
              {categories.map((cat) => {
                const IconComponent = getCategoryIcon(cat.id);
                const isActive = activeCategory === cat.id;

                return (
                  <button
                    key={cat.id}
                    id={`mentor-category-${categories.indexOf(cat)}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls="mentor-results"
                    tabIndex={isActive ? 0 : -1}
                    onKeyDown={(event) => {
                      const current = categories.indexOf(cat);
                      const count = categories.length;
                      const next = {
                        ArrowRight: (current + 1) % count,
                        ArrowLeft: (current + count - 1) % count,
                        Home: 0,
                        End: count - 1,
                      }[event.key];
                      if (next === undefined) return;
                      event.preventDefault();
                      setSelectedCategory(categories[next].id);
                      document.getElementById(`mentor-category-${next}`)?.focus();
                    }}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`inline-flex items-center gap-2 min-h-11 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full text-xs sm:text-[13px] font-semibold transition-all duration-200 cursor-pointer shadow-2xs shrink-0 ${
                      isActive
                        ? "bg-primary text-white ring-2 ring-white/40 shadow-sm"
                        : "bg-white text-text-primary border border-[var(--border-default)] hover:border-primary/40 hover:bg-[var(--surface-base)]"
                    }`}
                  >
                    <IconComponent
                      aria-hidden={true}
                      className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-white" : "text-text-secondary"}`}
                    />
                    <span>{cat.name}</span>
                    <span
                      className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isActive
                          ? "bg-[var(--primary-700)] text-white"
                          : "bg-[var(--surface-subtle)] text-text-secondary"
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input & Compact Sort Pill on Desktop Right */}
            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 w-full lg:w-72 xl:w-80 shrink-0">
              <div className="relative flex items-center sm:w-48 lg:w-auto lg:self-end shrink-0">
                <ArrowUpDown
                  className="absolute left-3.5 h-3.5 w-3.5 text-text-secondary pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="mentor-sort-select" className="sr-only">
                  Sort mentors
                </label>
                <select
                  id="mentor-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as MentorSortOption)}
                  aria-label="Sort mentors"
                  className="appearance-none w-full min-h-11 pl-9 pr-8 py-2 rounded-full bg-white text-text-primary text-xs font-semibold border border-[var(--border-default)] shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-primary cursor-pointer"
                >
                  {MENTOR_SORT_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      Sort: {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="absolute right-3 h-3.5 w-3.5 text-text-secondary pointer-events-none"
                  aria-hidden="true"
                />
              </div>

              <div className="relative flex items-center flex-1 lg:flex-none lg:w-full">
                <Search className="absolute left-3.5 h-4 w-4 text-text-secondary pointer-events-none" />
                <input
                  id="mentor-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
                  placeholder="Search mentors, company or expertise..."
                  aria-label="Search mentors by name, company, designation or expertise"
                  className="w-full min-h-11 pl-10 pr-11 py-2.5 rounded-full bg-white text-text-primary placeholder:text-text-secondary/80 text-xs sm:text-[13px] font-medium border border-[var(--border-default)] shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search query"
                    className="absolute right-1 grid size-9 place-items-center rounded-full text-text-secondary hover:text-text-primary hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className={layout === "current" ? styles.currentLayout : undefined}>
          {layout === "current" && introduction}
          <div
            className="min-w-0"
            id="mentor-results"
            role="tabpanel"
            aria-labelledby={`mentor-category-${categories.findIndex((cat) => cat.id === activeCategory)}`}
          >
            {layout !== "current" && filteredMentors.length > 0 && (
              <p className={styles.resultCount} role="status">
                {mentorShowcaseCopy.results(filteredMentors.length)}
              </p>
            )}
            {filteredMentors.length === 0 ? (
              <div className={styles.empty} role="status">
                <p className="font-semibold">No mentors match your search criteria.</p>
                <p className="text-sm">Try adjusting your keywords or selected category.</p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="min-h-11 rounded-lg px-4 text-sm font-semibold text-primary underline underline-offset-4"
                >
                  Clear Filters
                </button>
              </div>
            ) : layout === "current" ? (
              <MentorCarousel
                mentors={filteredMentors}
                initialMentorId={initialMentorId}
                isSearchActive={isSearchFocused || searchQuery.trim().length > 0}
              />
            ) : (
              <MentorShowcase
                layout={layout}
                mentors={filteredMentors}
                initialMentorId={initialMentorId}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
