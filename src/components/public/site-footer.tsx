"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  beginHomepageSectionNavigation,
  homepageNavigationHref,
} from "@/components/home/homepage-section-scroll";
import { ArrowRight, ArrowUp, Mail, MapPin, Phone } from "lucide-react";
import type { NavigationConfig, Organization } from "@/lib/content";

export interface SiteFooterProps {
  navigation?: NavigationConfig;
  organization?: Organization;
  className?: string;
}

/**
 * Deep Teal Editorial SiteFooter.
 * Matches approved visual reference with left-hand headline, soft-teal Enroll Now CTA,
 * Explore, Policies, & Get in touch columns, thin vertical column dividers, topographical contour lines,
 * and bottom utility row with smooth Back to top scrolling.
 */
export function SiteFooter({ organization, className = "" }: SiteFooterProps) {
  const pathname = usePathname();
  const currentYear = new Date().getFullYear();
  const orgEmail = organization?.email || "info@lnabd.org";
  const orgPhone = organization?.phone;
  const orgPhoneHref = orgPhone ? `tel:${orgPhone.replace(/[^\d+]/g, "")}` : null;
  const orgAddress = organization?.address
    ? `${organization.address.street}, ${organization.address.city}${
        organization.address.postalCode ? ` ${organization.address.postalCode}` : ""
      }`
    : null;

  const handleNavClick = (href: string) => (e: React.MouseEvent) => {
    beginHomepageSectionNavigation(href, e);
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (
      href.startsWith("/#") &&
      typeof window !== "undefined" &&
      window.location.pathname === "/"
    ) {
      const id = href.replace("/#", "");
      const el = document.getElementById(id);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth" });
        window.history.pushState(null, "", href);
      }
    }
  };

  const handleBackToTop = (e: React.MouseEvent) => {
    e.preventDefault();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (pathname?.startsWith("/enroll")) {
    return (
      <footer
        className={`w-full bg-white border-t border-[#D7E2E7] text-[#354F5C] ${className}`}
        role="contentinfo"
      >
        <nav
          aria-label="Admissions policies"
          className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-3 px-4 py-4 sm:px-6 lg:px-8 text-sm"
        >
          <Link
            href="/terms"
            className="inline-flex min-h-11 items-center hover:text-[#102C3B] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]"
          >
            Terms
          </Link>
          <span aria-hidden="true" className="text-[#8FA8B5]">
            ·
          </span>
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center hover:text-[#102C3B] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]"
          >
            Privacy
          </Link>
          <span aria-hidden="true" className="text-[#8FA8B5]">
            ·
          </span>
          <Link
            href="/refund-policy"
            className="inline-flex min-h-11 items-center hover:text-[#102C3B] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]"
          >
            Refund policy
          </Link>
        </nav>
      </footer>
    );
  }

  return (
    <footer
      className={`relative w-full bg-gradient-to-br from-[#0B2239] via-[#073647] to-[#064A58] text-[#E0ECEE] border-t border-[#8ABBC2]/30 overflow-hidden ${className}`}
      role="contentinfo"
    >
      {/* Subtle Top-Left Luminous Teal Wash */}
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(8,124,153,0.28),transparent_55%)] pointer-events-none select-none"
        aria-hidden="true"
      />

      {/* Subtle Topographical Contour Lines along Far-Right Edge */}
      <div
        className="absolute right-0 top-0 bottom-0 w-56 sm:w-64 lg:w-72 pointer-events-none overflow-hidden select-none opacity-15 [mask-image:linear-gradient(to_left,black_10%,transparent_85%)]"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 500 600"
          fill="none"
          className="w-full h-full object-cover object-right"
          preserveAspectRatio="none"
        >
          <path
            d="M120 0 C180 120, 160 220, 240 320 C320 420, 280 500, 360 600"
            stroke="#C5E2E5"
            strokeWidth="1.2"
          />
          <path
            d="M180 0 C240 140, 210 240, 300 350 C380 440, 340 520, 420 600"
            stroke="#C5E2E5"
            strokeWidth="1.2"
          />
          <path
            d="M240 0 C300 150, 270 260, 360 380 C430 460, 400 530, 470 600"
            stroke="#C5E2E5"
            strokeWidth="1.2"
          />
          <path
            d="M300 0 C360 160, 330 280, 410 400 C470 480, 450 540, 500 600"
            stroke="#C5E2E5"
            strokeWidth="1.2"
          />
          <path
            d="M360 0 C410 170, 390 290, 460 420 C500 490, 480 550, 520 600"
            stroke="#C5E2E5"
            strokeWidth="1.2"
          />
          <path
            d="M60 0 C120 100, 100 200, 180 300 C250 390, 220 480, 300 600"
            stroke="#C5E2E5"
            strokeWidth="1"
            opacity="0.6"
          />
          <path
            d="M0 0 C60 90, 50 180, 120 280 C190 370, 170 460, 240 600"
            stroke="#C5E2E5"
            strokeWidth="1"
            opacity="0.4"
          />
        </svg>
      </div>

      <div
        className={`relative z-10 ${pathname === "/" ? "lna-home-rail" : "lna-content"} pt-16 sm:pt-20 lg:pt-24 pb-8 sm:pb-12`}
      >
        {/* Main Content Layout: Headline & CTA on Left, Navigation Columns on Right */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(260px,1.05fr)_minmax(0,1.65fr)] lg:grid-cols-[minmax(320px,1.15fr)_minmax(0,1.65fr)] items-start gap-12 md:gap-10 lg:gap-14 xl:gap-16">
          {/* Left Column: Brand Lockup, Editorial Headline, Vibrant Enroll Now Button */}
          <div className="max-w-md">
            <Link
              prefetch={false}
              href="/"
              className="inline-flex flex-col items-start gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5E2E5] rounded-lg group"
              aria-label={`${organization?.name || "Lead Nation Academy"} Home`}
            >
              <img
                src="/images/brand/logo-white.png"
                alt="Lead Nation Academy Emblem"
                className="h-20 sm:h-24 w-auto object-contain select-none transition-transform duration-200 group-hover:scale-105"
              />
              <span className="font-sans text-xl sm:text-2xl font-bold text-white tracking-tight">
                Lead Nation Academy
              </span>
            </Link>

            <div className="w-12 h-1 rounded-full bg-[#087C99] mt-7 mb-4" aria-hidden="true" />

            <h2 className="font-sans text-3xl sm:text-4xl lg:text-[46px] font-bold text-white tracking-tight leading-[1.1] mb-7 sm:mb-8">
              Ready for your
              <br />
              <span className="underline decoration-[#E9B44C] decoration-2 underline-offset-8">
                next step?
              </span>
            </h2>

            <div>
              <Link
                prefetch={false}
                href="/enroll"
                className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#087C99] text-white hover:bg-[#0A90B0] border border-white/25 transition-all font-semibold text-sm sm:text-base shadow-lg shadow-black/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5E2E5]"
              >
                <span>Enroll Now</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  strokeWidth={2.5}
                />
              </Link>
            </div>
          </div>

          {/* Right Columns: Explore + Divider + Policies + Divider + Get in touch */}
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)_1px_minmax(0,1.4fr)] items-start gap-8 sm:gap-5 lg:gap-7 xl:gap-9 w-full md:pt-2">
            {/* Explore Column */}
            <div className="min-w-0">
              <div className="w-5 h-0.5 rounded-full bg-[#38B2C6] mb-3" aria-hidden="true" />
              <h3 className="font-sans text-lg sm:text-xl font-bold text-white mb-4 sm:mb-5 tracking-tight">
                Explore
              </h3>
              <ul className="space-y-3 sm:space-y-3.5 text-sm sm:text-base text-[#D4E8EB]">
                <li>
                  <Link
                    prefetch={false}
                    href="/about"
                    className="hover:text-white transition-colors cursor-pointer block"
                  >
                    About Us
                  </Link>
                </li>
                <li>
                  <Link
                    prefetch={false}
                    href="/#courses"
                    onClick={handleNavClick("/#courses")}
                    className="hover:text-white transition-colors cursor-pointer block"
                  >
                    Courses
                  </Link>
                </li>
                <li>
                  <Link
                    prefetch={false}
                    href={homepageNavigationHref("/#mentors")}
                    onClick={handleNavClick("/#mentors")}
                    className="hover:text-white transition-colors cursor-pointer block"
                  >
                    Mentors
                  </Link>
                </li>
                <li>
                  <Link
                    prefetch={false}
                    href="/#internships"
                    onClick={handleNavClick("/#internships")}
                    className="hover:text-white transition-colors cursor-pointer block"
                  >
                    Internship
                  </Link>
                </li>
                <li>
                  <Link
                    prefetch={false}
                    href="/news"
                    className="hover:text-white transition-colors cursor-pointer block"
                  >
                    News
                  </Link>
                </li>
              </ul>
            </div>

            {/* Divider */}
            <div
              className="hidden sm:block w-px bg-white/15 self-stretch my-1"
              aria-hidden="true"
            />

            {/* Policies Column */}
            <div className="min-w-0">
              <div className="w-5 h-0.5 rounded-full bg-[#38B2C6] mb-3" aria-hidden="true" />
              <h3 className="font-sans text-lg sm:text-xl font-bold text-white mb-4 sm:mb-5 tracking-tight">
                Policies
              </h3>
              <ul className="space-y-3 sm:space-y-3.5 text-sm sm:text-base text-[#D4E8EB]">
                <li>
                  <Link
                    prefetch={false}
                    href="/terms"
                    className="hover:text-white transition-colors cursor-pointer block"
                  >
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link
                    prefetch={false}
                    href="/privacy"
                    className="hover:text-white transition-colors cursor-pointer block"
                  >
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>

            {/* Divider */}
            <div
              className="hidden sm:block w-px bg-white/15 self-stretch my-1"
              aria-hidden="true"
            />

            {/* Get in touch Column */}
            <div className="min-w-0">
              <div className="w-5 h-0.5 rounded-full bg-[#E9B44C] mb-3" aria-hidden="true" />
              <h3 className="font-sans text-lg sm:text-xl font-bold text-white mb-4 sm:mb-5 tracking-tight">
                Get in touch
              </h3>
              <ul className="space-y-3.5 sm:space-y-4 text-sm sm:text-base text-[#D4E8EB]">
                <li>
                  <Link
                    prefetch={false}
                    href="/#contact"
                    onClick={handleNavClick("/#contact")}
                    className="inline-flex items-center gap-3 hover:text-white transition-colors cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-[#C5E2E5] shrink-0" strokeWidth={1.8} />
                    <span>Contact Us</span>
                  </Link>
                </li>
                <li>
                  <a
                    href={`mailto:${orgEmail}`}
                    className="inline-flex items-center gap-3 hover:text-white transition-colors cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-[#C5E2E5] shrink-0" strokeWidth={1.8} />
                    <span>{orgEmail}</span>
                  </a>
                </li>
                {orgPhone && orgPhoneHref && (
                  <li>
                    <a
                      href={orgPhoneHref}
                      className="inline-flex items-center gap-3 hover:text-white transition-colors cursor-pointer"
                    >
                      <Phone className="w-4 h-4 text-[#C5E2E5] shrink-0" strokeWidth={1.8} />
                      <span>{orgPhone}</span>
                    </a>
                  </li>
                )}
                {orgAddress && (
                  <li className="inline-flex items-start gap-3 text-[#D4E8EB]">
                    <MapPin className="w-4 h-4 text-[#C5E2E5] shrink-0 mt-1" strokeWidth={1.8} />
                    <span>{orgAddress}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* Horizontal Divider Line */}
        <div className="w-full h-px bg-white/15 mt-14 sm:mt-18 lg:mt-20 mb-6 sm:mb-8" />

        {/* Bottom Utility Row: Copyright on Left, Back to Top on Right */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs sm:text-sm text-[#A9C7CB]">
          <p>© {currentYear} Lead Nation Academy. All rights reserved.</p>

          <button
            type="button"
            onClick={handleBackToTop}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/5 text-[#E0ECEE] hover:bg-white/12 hover:text-white transition-colors font-medium cursor-pointer focus-visible:outline-hidden"
          >
            <span>Back to top</span>
            <ArrowUp className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
      </div>
    </footer>
  );
}
