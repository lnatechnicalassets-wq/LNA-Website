"use client";

import * as React from "react";
import Link from "next/link";
import {
  beginHomepageSectionNavigation,
  homepageNavigationHref,
} from "@/components/home/homepage-section-scroll";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { DemoLogo } from "@/components/ui/demo-logo";
import { Button } from "@/components/ui/button";
import { MobileNav } from "./mobile-nav";
import { cn } from "@/lib/utils";
import type { NavigationConfig, Organization } from "@/lib/content";

export interface SiteHeaderProps {
  navigation: NavigationConfig;
  organization: Organization;
  className?: string;
}

/**
 * Accessible SiteHeader component (WCAG 2.2 AA).
 * Sticky top navigation shell with responsive drawer and demo banner.
 */
export function SiteHeader({ navigation, organization, className = "" }: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [activeSection, setActiveSection] = React.useState("");
  const headerRef = React.useRef<HTMLElement>(null);
  const progress = React.useRef<HTMLSpanElement>(null);
  const pathname = usePathname();
  const isEnrollmentRoute = Boolean(pathname?.startsWith("/enroll"));
  const { header } = navigation;

  React.useEffect(() => {
    let frame = 0;
    const updateScroll = () => {
      frame = 0;
      const range = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
      if (headerRef.current) headerRef.current.dataset.condensed = String(window.scrollY > 48);
      if (progress.current) progress.current.style.transform = `scaleX(${ratio})`;
      const readingLine = (headerRef.current?.getBoundingClientRect().height ?? 80) + 24;
      const visibleSection =
        pathname === "/"
          ? ["courses", "mentors", "reviews", "internships", "contact"].find((id) => {
              const bounds = document.getElementById(id)?.getBoundingClientRect();
              return bounds && bounds.top <= readingLine && bounds.bottom > readingLine;
            })
          : undefined;
      setActiveSection((current) =>
        current === visibleSection ? current : (visibleSection ?? "")
      );
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateScroll);
    };
    updateScroll();
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(onScroll);
    if (observer) observer.observe(document.body);
    const streamedContent = document.querySelector("[data-lna-streaming]");
    const streamObserver =
      streamedContent && typeof MutationObserver !== "undefined"
        ? new MutationObserver(onScroll)
        : undefined;
    if (streamObserver && streamedContent) {
      streamObserver.observe(streamedContent, { childList: true, subtree: true });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("hashchange", onScroll);
    window.addEventListener("popstate", onScroll);
    window.addEventListener("lna:section-ready", onScroll);
    return () => {
      observer?.disconnect();
      streamObserver?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("hashchange", onScroll);
      window.removeEventListener("popstate", onScroll);
      window.removeEventListener("lna:section-ready", onScroll);
    };
  }, [pathname]);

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
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
        window.history.pushState(null, "", href);
        setActiveSection(id);
      }
    }
  };

  if (isEnrollmentRoute) {
    return (
      <header className={cn("w-full bg-white border-b border-[#D7E2E7]", className)} role="banner">
        <div className="mx-auto flex h-16 sm:h-[72px] w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            prefetch={false}
            href="/"
            className="flex items-center shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]"
            aria-label={`${organization.name} Home`}
          >
            <DemoLogo
              size="sm"
              name={organization.name}
              showTagline={false}
              showDemoBadge={false}
            />
          </Link>
          <nav
            aria-label="Admissions utility links"
            className="flex items-center gap-2.5 sm:gap-4 text-sm font-medium text-[#102C3B]"
          >
            <Link
              href="/status"
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded px-1 hover:text-[#107C6A] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]"
            >
              Application status
            </Link>
            <span aria-hidden="true" className="text-[#CBD8DF]">
              |
            </span>
            <Link
              href="/#contact"
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded px-1 hover:text-[#107C6A] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]"
            >
              Need help?
            </Link>
          </nav>
        </div>
      </header>
    );
  }

  return (
    <header
      ref={headerRef}
      className={cn(
        "lna-public-header sticky top-0 z-50 w-full bg-surface-card/92 backdrop-blur-md border-b border-border-subtle shadow-[0_2px_12px_-6px_rgba(13,27,32,0.08)] transition-all duration-300",
        className
      )}
      role="banner"
    >
      <div
        className={cn(
          "h-16 sm:h-20 flex items-center justify-between gap-4 lg:gap-8",
          pathname === "/" ? "lna-home-rail" : "w-full max-w-[86rem] mx-auto px-4 sm:px-6"
        )}
      >
        {/* Logo Brand Lockup */}
        <Link
          prefetch={false}
          href="/"
          className="flex items-center shrink-0 rounded-xl transition-transform duration-200 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          aria-label={`${organization.name} Home`}
        >
          <DemoLogo
            variant="full"
            size="md"
            name={organization.name}
            showTagline={false}
            showDemoBadge={false}
          />
        </Link>

        {/* Desktop Navigation Links */}
        <nav
          aria-label="Main Navigation"
          className="hidden lg:flex items-center gap-1 rounded-full bg-surface-subtle/85 border border-border-default px-1.5 py-1 shadow-[0_2px_8px_-4px_rgba(13,27,32,0.08)] backdrop-blur-md"
        >
          {header.navItems.map((item) => {
            const isNews =
              item.href === "/news" &&
              (pathname === "/news" || Boolean(pathname?.startsWith("/news/")));
            const isAbout =
              item.href === "/about" &&
              (pathname === "/about" || Boolean(pathname?.startsWith("/about/")));
            const isSection = pathname === "/" && item.href === `/#${activeSection}`;
            const isActive = isNews || isAbout || isSection;

            return (
              <Link
                prefetch={false}
                key={item.href}
                href={homepageNavigationHref(item.href)}
                onClick={handleNavClick(item.href)}
                aria-current={isSection ? "location" : isActive ? "page" : undefined}
                className={cn(
                  "relative px-4 py-2 rounded-full text-[13.5px] font-semibold tracking-[-0.01em] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 cursor-pointer",
                  isActive
                    ? "bg-white text-[#086477] font-bold shadow-[0_2px_8px_-2px_rgba(8,100,119,0.18)]"
                    : "text-[#3D5A62] hover:text-[#086477] hover:bg-white/75 hover:-translate-y-px"
                )}
              >
                {item.label}
                <span
                  className="lna-active-underline absolute bottom-1 left-4 right-4 h-0.5 rounded-full bg-[#086477]"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right CTA Actions */}
        <div className="hidden lg:flex items-center gap-3">
          <Link
            prefetch={false}
            href={header.cta.href}
            onClick={handleNavClick(header.cta.href)}
            className="inline-flex h-11 items-center rounded-full bg-[#086477] px-6 text-sm font-bold tracking-[-0.01em] text-white shadow-[-3px_-3px_8px_rgba(255,255,255,0.85),5px_5px_14px_rgba(8,75,90,0.28),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:bg-[#06505F] hover:-translate-y-0.5 hover:shadow-[-4px_-4px_10px_rgba(255,255,255,0.9),7px_7px_18px_rgba(8,75,90,0.36)] active:translate-y-0 active:scale-[0.98]"
          >
            {header.cta.label}
          </Link>
        </div>

        {/* Mobile Hamburger Trigger */}
        <div className="flex lg:hidden items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen(true)}
            aria-label="Open Navigation Menu"
            aria-expanded={mobileOpen}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#A7F9EC]/80 bg-surface-base text-primary-900 shadow-[-3px_-3px_7px_rgba(255,255,255,0.9),3px_3px_8px_rgba(8,75,90,0.09)] hover:bg-white transition-all duration-200"
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <MobileNav
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        navItems={header.navItems}
        activeSection={pathname === "/" ? activeSection : ""}
        cta={header.cta}
        organization={organization}
      />
      <span ref={progress} className="lna-scroll-progress" aria-hidden="true" />
    </header>
  );
}
