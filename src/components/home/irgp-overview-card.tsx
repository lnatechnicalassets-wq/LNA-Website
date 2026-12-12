"use client";

import { ArrowUpRight } from "lucide-react";
import type { IrgpStory } from "@/lib/content";

export interface IrgpOverviewCardProps {
  story: IrgpStory;
  onExploreClick: () => void;
}

export function IrgpOverviewCard({ story, onExploreClick }: IrgpOverviewCardProps) {
  return (
    <div className="flex h-full flex-col justify-between rounded-[20px] border border-[#D2E3E2] bg-white p-6 shadow-[0_8px_28px_rgba(8,75,90,0.07)] sm:p-8 lg:p-10">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D2E3E2] pb-5">
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#086477]">
            {story.badge}
          </span>
          <span className="text-xs font-semibold text-[#42616A]">{story.status}</span>
        </div>

        <h3 className="mt-7 max-w-[21ch] font-sans text-2xl font-bold leading-[1.12] tracking-[-0.04em] text-[#172E35] sm:text-3xl lg:text-[2.25rem]">
          {story.title}
        </h3>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.1em] text-[#086477]">
          {story.batch} <span className="px-1.5 text-[#91AAAA]">/</span> {story.period}
        </p>
        <p className="mt-6 max-w-[58ch] text-sm leading-relaxed text-[#3D5A62] sm:text-base">
          {story.description}
        </p>

        <ul className="mt-7 max-w-[64ch] border-t border-[#D2E3E2]">
          {story.objectives.slice(0, 2).map((objective, index) => (
            <li
              key={objective}
              className="flex gap-4 border-b border-[#D2E3E2] py-3.5 text-sm leading-snug text-[#334E56]"
            >
              <span className="shrink-0 font-semibold tabular-nums text-[#086477]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{objective}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={onExploreClick}
        aria-label={`Explore details of ${story.title}`}
        className="mt-8 inline-flex min-h-11 w-fit items-center gap-3 border-b border-[#086477] pb-1 text-sm font-bold text-[#086477] transition-colors hover:text-[#04333C] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#086477]"
      >
        {story.ctaText}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
