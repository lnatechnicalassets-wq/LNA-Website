"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import { X, ExternalLink } from "lucide-react";
import type { Mentor } from "@/lib/content";
import { formatMentorRoleWithCompany, getMentorAvatar, getMentorCompanyLogos } from "@/lib/mentors";
import { CompanyLogo, OfficialCompanyLogo } from "./company-logo";
import { usesMentorMediaSource } from "@/lib/mentor-media";

export interface MentorQuickViewModalProps {
  mentor: Mentor;
  onClose: () => void;
}

export function MentorQuickViewModal({ mentor, onClose }: MentorQuickViewModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // Save previously focused element to restore focus on close
    previouslyFocusedElement.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Lock background scroll
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus close button inside modal
    const closeBtn = modalRef.current?.querySelector<HTMLButtonElement>("button[data-close-btn]");
    closeBtn?.focus();

    // Escape key listener & Tab focus trap
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab" && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocusedElement.current?.isConnected) {
        previouslyFocusedElement.current.focus();
      }
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-mentor-name"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-[560px] sm:max-w-[600px] bg-[#FAF9F6] text-[#172E35] rounded-2xl shadow-[0_28px_70px_-18px_rgba(4,28,38,0.45)] border border-[#e4ddd0] overflow-hidden max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 ease-out"
      >
        <MentorQuickViewDetails
          mentor={mentor}
          onClose={onClose}
          titleId="quick-view-mentor-name"
        />
      </div>
    </div>
  );
}

export function MentorQuickViewDetails({
  mentor,
  onClose,
  titleId,
}: {
  mentor: Mentor;
  onClose?: () => void;
  titleId?: string;
}) {
  const avatarSrc = getMentorAvatar(mentor);
  const companyLogos = getMentorCompanyLogos(mentor);
  const fallbackHistoryLogos = companyLogos.length === 0 ? (mentor.careerHistory ?? []) : [];
  const expertiseList = mentor.expertise ?? [];

  return (
    <>
      {/* Executive Petrol-Navy Header Band */}
      <div className="relative bg-gradient-to-br from-[#062832] via-[#08424f] to-[#05232c] px-6 py-6 sm:px-7 sm:py-6 text-white">
        {onClose && (
          <button
            type="button"
            data-close-btn
            onClick={onClose}
            aria-label="Close mentor details"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white/85 hover:text-white hover:bg-white/20 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#f3ca52] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 pr-8">
          {/* Portrait */}
          <div className="relative w-24 h-28 sm:w-28 sm:h-32 rounded-xl overflow-hidden bg-gradient-to-b from-[#faf6ee] via-[#f3ebda] to-[#e8dcc4] ring-1 ring-[#e2c675]/80 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.9)] shrink-0">
            <Image
              src={avatarSrc}
              unoptimized={usesMentorMediaSource(avatarSrc)}
              alt={mentor.name}
              fill
              sizes="128px"
              className="object-contain object-bottom pt-1.5"
            />
          </div>

          {/* Mentor Identity */}
          <div className="flex-1 min-w-0">
            <span className="inline-block text-[10px] font-bold uppercase tracking-[0.18em] text-[#f3ca52] mb-1.5">
              Industry Mentor
            </span>
            <h3
              id={titleId}
              className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight leading-snug"
            >
              {mentor.name}
            </h3>
            <p className="text-xs sm:text-[13px] font-medium text-[#cbe4e7] mt-1 leading-snug">
              {formatMentorRoleWithCompany(mentor)}
            </p>
          </div>
        </div>
      </div>

      {/* Editorial Body */}
      <div className="p-6 sm:p-7">
        {/* Biography */}
        <p className="text-sm text-[#314a52] leading-relaxed">{mentor.bio}</p>

        {/* Companies & Experience Section */}
        {(companyLogos.length > 0 || fallbackHistoryLogos.length > 0) && (
          <div className="mt-5 pt-4 border-t border-[#e6e2da]">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526E77] block mb-2.5">
              Companies &amp; Experience
            </span>
            <div className="inline-flex flex-wrap items-center gap-4 rounded-xl bg-white border border-[#e6e2da] px-4 py-2.5">
              {companyLogos.length > 0
                ? companyLogos.map((logo) => (
                    <OfficialCompanyLogo
                      key={logo.src}
                      src={logo.src}
                      alt={logo.alt}
                      size="modal"
                      compact={companyLogos.length > 1}
                    />
                  ))
                : fallbackHistoryLogos.map((item, idx) => (
                    <CompanyLogo
                      key={idx}
                      name={item.company}
                      logoIcon={item.logoIcon}
                      className="text-[#172E35]"
                    />
                  ))}
            </div>
          </div>
        )}

        {/* Expertise Tags */}
        {expertiseList.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#e6e2da]">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526E77] block mb-2.5">
              Expertise
            </span>
            <div className="flex flex-wrap gap-2">
              {expertiseList.map((tag, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-3 py-1 rounded-md text-xs font-semibold bg-[#f1efe9] text-[#172E35] border border-[#e4dfd4]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-6 pt-4 border-t border-[#e6e2da] flex items-center justify-between gap-3">
          {mentor.linkedInUrl ? (
            <a
              href={mentor.linkedInUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#086477] hover:bg-[#06505F] text-white text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#086477]"
            >
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded bg-white text-[#086477] font-bold text-[9px] leading-none">
                in
              </span>
              <span>View on LinkedIn</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <span className="text-xs text-[#647b83]">LinkedIn profile unavailable</span>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#d8d3c8] bg-white hover:bg-[#f1efe9] text-xs font-semibold text-[#172E35] transition-colors cursor-pointer"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </>
  );
}
