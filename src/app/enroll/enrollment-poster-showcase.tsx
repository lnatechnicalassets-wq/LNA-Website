"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { clsx } from "clsx";
import { ChevronLeft, ChevronRight, Pause, Play, Calendar, Building } from "lucide-react";
import { enrollmentPosterCopy, enrollmentPosters } from "@/lib/enrollment/posters";

const posterControlClass =
  "inline-flex size-11 items-center justify-center rounded-lg text-primary-800 hover:bg-primary-50 focus-visible:outline-2 focus-visible:outline-offset-2";

export function EnrollmentPosterShowcase() {
  const [activePosterIndex, setActivePosterIndex] = useState(0);
  const [postersHovered, setPostersHovered] = useState(false);
  const [postersPaused, setPostersPaused] = useState(false);
  const [postersFocused, setPostersFocused] = useState(false);
  const [reducePosterMotion, setReducePosterMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!preference) return;
    const update = () => setReducePosterMotion(preference.matches);
    update();
    preference.addEventListener?.("change", update);
    return () => preference.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (postersHovered || postersPaused || postersFocused || reducePosterMotion) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setActivePosterIndex((prev) => (prev + 1) % enrollmentPosters.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [postersHovered, postersPaused, postersFocused, reducePosterMotion]);

  function movePoster(direction: number) {
    setActivePosterIndex(
      (index) => (index + direction + enrollmentPosters.length) % enrollmentPosters.length
    );
  }

  return (
    <aside
      aria-label={enrollmentPosterCopy.heading}
      className="w-full min-w-0 md:sticky md:top-24 md:self-start md:order-1 md:col-span-5 lg:top-24 lg:col-span-6"
      onMouseEnter={() => setPostersHovered(true)}
      onMouseLeave={() => setPostersHovered(false)}
      onFocus={() => setPostersFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPostersFocused(false);
      }}
    >
      <figure className="mx-auto max-w-[400px] lg:max-w-[480px] xl:max-w-[520px]">
        <div className="overflow-hidden rounded-2xl border border-[#086477]/25 bg-surface-base shadow-[0_14px_34px_-10px_rgba(4,51,60,0.3)]">
          <div className="relative aspect-[31/30] overflow-hidden bg-surface-base">
            {enrollmentPosters.map((poster, index) => (
              <div
                key={poster.src}
                className={clsx(
                  "absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none",
                  activePosterIndex === index ? "z-10 opacity-100" : "pointer-events-none opacity-0"
                )}
                aria-hidden={activePosterIndex !== index}
              >
                <Image
                  src={poster.src}
                  alt={poster.alt}
                  fill
                  sizes="(max-width: 767px) 400px, (max-width: 1279px) 40vw, 520px"
                  className="object-cover object-top"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 bg-gradient-to-r from-[#032931] via-[#064A57] to-[#04333C] p-3 text-white border-t border-[#A7F9EC]/25">
            <div className="inline-flex items-center gap-2.5 rounded-xl bg-white/10 border border-[#A7F9EC]/35 px-3 py-2">
              <Calendar className="h-4 w-4 text-[#A7F9EC] shrink-0" aria-hidden="true" />
              <div className="min-w-0 leading-tight">
                <span className="block text-xs font-extrabold tracking-tight text-white tabular-nums">
                  16 Live Sessions
                </span>
                <span className="block text-[10px] font-medium text-[#C5E2E5]">
                  1.5 hours each
                </span>
              </div>
            </div>

            <div className="inline-flex items-center gap-2.5 rounded-xl bg-white/10 border border-[#FFC34A]/45 px-3 py-2">
              <Building className="h-4 w-4 text-[#FFC34A] shrink-0" aria-hidden="true" />
              <div className="min-w-0 leading-tight">
                <span className="block text-xs font-extrabold tracking-tight text-white tabular-nums">
                  2 Industry Visits
                </span>
                <span className="block text-[10px] font-medium text-[#FFE5A3]">
                  Corporate exposure
                </span>
              </div>
            </div>
          </div>
        </div>
        <figcaption className="flex flex-wrap items-center justify-between gap-2 py-2">
          <p className="min-w-0 text-xs text-text-secondary">
            <strong className="block text-text-primary">{enrollmentPosterCopy.heading}</strong>
            {enrollmentPosterCopy.disclaimer}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              className={posterControlClass}
              aria-label={enrollmentPosterCopy.previous}
              onClick={() => movePoster(-1)}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            {!reducePosterMotion && (
              <button
                type="button"
                className={posterControlClass}
                aria-label={postersPaused ? enrollmentPosterCopy.play : enrollmentPosterCopy.pause}
                onClick={() => setPostersPaused((paused) => !paused)}
              >
                {postersPaused ? (
                  <Play size={16} aria-hidden="true" />
                ) : (
                  <Pause size={16} aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              className={posterControlClass}
              aria-label={enrollmentPosterCopy.next}
              onClick={() => movePoster(1)}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </figcaption>
      </figure>
    </aside>
  );
}
