import React from "react";
import Image from "next/image";
import { Mail, MapPin, Clock, Phone, ArrowUpRight } from "lucide-react";
import { ContactConfig } from "@/lib/content";

interface ContactInfoProps {
  config: ContactConfig;
}

function buildGoogleMapsHref(config: ContactConfig): string {
  if (config.mapUrl) return config.mapUrl;
  const query = [
    config.officeAddress.line1,
    config.officeAddress.line2,
    config.officeAddress.city,
    config.officeAddress.country,
  ]
    .filter(Boolean)
    .join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function ContactInfo({ config }: ContactInfoProps) {
  const { visibility } = config;
  const mapsHref = buildGoogleMapsHref(config);

  return (
    <div className="w-full h-full rounded-[24px] bg-gradient-to-br from-[#032931] via-[#064A57] to-[#04333C] text-white border border-[#A7F9EC]/25 shadow-[0_18px_40px_-12px_rgba(4,51,60,0.38)] p-6 sm:p-8 flex flex-col justify-between gap-6 overflow-hidden">
      {/* Direct Clickable Contact Channels */}
      <div className="grid grid-cols-1 gap-3.5">
        {/* Official Phone Number (rendered only when verified and enabled) */}
        {visibility.showPhone && config.phoneDisplay && (
          <a
            href={`tel:${config.phone}`}
            aria-label={config.phoneDisplay}
            className="group flex items-start justify-between gap-3.5 rounded-2xl bg-white/10 border border-[#A7F9EC]/25 p-4 transition-all duration-200 hover:bg-white/15 hover:border-[#FFC34A]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#FFC34A]/40 flex items-center justify-center text-[#FFC34A] shrink-0">
                <Phone className="w-4.5 h-4.5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#A7F9EC] tracking-[0.14em] uppercase">
                  Call Admissions
                </p>
                <p className="mt-0.5 text-sm sm:text-base font-bold text-white group-hover:text-[#FFC34A] transition-colors">
                  {config.phoneDisplay}
                </p>
              </div>
            </div>
            <ArrowUpRight
              className="w-4 h-4 text-[#A7F9EC]/75 shrink-0 mt-1 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FFC34A]"
              aria-hidden="true"
            />
          </a>
        )}

        {/* Email Address */}
        {visibility.showEmail && config.email && (
          <a
            href={`mailto:${config.email}`}
            className="group flex items-start justify-between gap-3.5 rounded-2xl bg-white/10 border border-[#A7F9EC]/25 p-4 transition-all duration-200 hover:bg-white/15 hover:border-[#A7F9EC]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#A7F9EC]/35 flex items-center justify-center text-[#A7F9EC] shrink-0">
                <Mail className="w-4.5 h-4.5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#A7F9EC] tracking-[0.14em] uppercase">
                  Email
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white group-hover:text-[#A7F9EC] transition-colors break-all">
                  {config.email}
                </p>
              </div>
            </div>
            <ArrowUpRight
              className="w-4 h-4 text-[#A7F9EC]/75 shrink-0 mt-1 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </a>
        )}

        {/* Office Address (Redirects to Google Maps) */}
        {visibility.showAddress && config.officeAddress && (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-start justify-between gap-3.5 rounded-2xl bg-white/10 border border-[#A7F9EC]/25 p-4 transition-all duration-200 hover:bg-white/15 hover:border-[#A7F9EC]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#A7F9EC]/35 flex items-center justify-center text-[#A7F9EC] shrink-0">
                <MapPin className="w-4.5 h-4.5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#A7F9EC] tracking-[0.14em] uppercase">
                  Office Location · Open in Maps
                </p>
                <address className="mt-0.5 not-italic text-xs sm:text-sm font-medium text-[#E2ECEE] leading-snug group-hover:text-white transition-colors">
                  {config.officeAddress.line1}, {config.officeAddress.line2}
                  <br />
                  {config.officeAddress.city}, {config.officeAddress.country}
                </address>
              </div>
            </div>
            <ArrowUpRight
              className="w-4 h-4 text-[#A7F9EC]/75 shrink-0 mt-1 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </a>
        )}

        {/* Office Hours */}
        {visibility.showHours && config.officeHours && (
          <div className="flex items-start gap-3.5 rounded-2xl bg-white/5 border border-[#A7F9EC]/15 p-4">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#A7F9EC]/25 flex items-center justify-center text-[#A7F9EC] shrink-0">
              <Clock className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#A7F9EC] tracking-[0.14em] uppercase">
                Office Hours
              </p>
              <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#E2ECEE]">
                {config.officeHours}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Office Architecture Visual at bottom with clear representative illustration label */}
      {visibility.showOfficeVisual && (
        <div className="pt-2">
          <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden border border-[#A7F9EC]/25">
            <Image
              src="/images/contact-office.jpg"
              alt="Representative executive learning facility (illustration)"
              fill
              sizes="(max-width: 1024px) 100vw, 480px"
              className="object-cover"
            />
            <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-slate-900/75 backdrop-blur-xs text-[10px] font-medium text-white select-none">
              Representative Learning Environment
            </div>
          </div>
          <p className="mt-2 text-[11px] text-[#C5E2E5] text-center sm:text-left leading-tight">
            Illustrative executive learning space • Training venue confirmed upon batch admission
          </p>
        </div>
      )}
    </div>
  );
}
