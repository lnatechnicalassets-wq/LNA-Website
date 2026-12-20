"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { IrgpStory } from "@/lib/content";

export interface IrgpOverviewCardProps {
  story: IrgpStory;
}

export function IrgpOverviewCard({ story }: IrgpOverviewCardProps) {
  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[22px] border border-[#f6c953]/25 bg-gradient-to-br from-[#0b1e33] via-[#102a46] to-[#0c3d52] p-6 shadow-[0_22px_46px_-16px_rgba(11,30,51,0.38),inset_0_1px_0_rgba(255,255,255,0.12)] sm:p-8 lg:p-10">
      <div
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#e09e14] via-[#f6c953] to-[#ffe08a]"
        aria-hidden="true"
      />
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-5">
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#ffe08a]">
            {story.badge}
          </span>
          <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white/90">
            {story.status}
          </span>
        </div>

        <h3 className="mt-7 max-w-[21ch] font-sans text-2xl font-bold leading-[1.12] tracking-[-0.04em] text-white sm:text-3xl lg:text-[2.25rem]">
          {story.title}
        </h3>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.1em] text-[#f6c953]">
          {story.batch} <span className="px-1.5 text-white/40">/</span> {story.period}
        </p>
        <p className="mt-6 max-w-[58ch] text-sm leading-relaxed text-white/80 sm:text-base">
          {story.description}
        </p>

        <ul className="mt-7 max-w-[64ch] border-t border-white/15">
          {story.objectives.slice(0, 2).map((objective, index) => (
            <li
              key={objective}
              className="flex gap-4 border-b border-white/15 py-3.5 text-sm leading-snug text-white/85"
            >
              <span className="shrink-0 font-bold tabular-nums text-[#ffe08a]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{objective}</span>
            </li>
          ))}
        </ul>
      </div>

      <Link
        href="/courses/irgp"
        prefetch={false}
        aria-label={`Explore details of ${story.title}`}
        className="mt-8 inline-flex min-h-11 w-fit items-center gap-2.5 rounded-xl bg-gradient-to-br from-[#ffe08a] via-[#f6c953] to-[#d99b1e] px-5 py-3 text-sm font-bold text-[#0b253c] shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_10px_22px_-6px_rgba(246,201,83,0.38)] transition-all hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6c953]"
      >
        {story.ctaText}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
