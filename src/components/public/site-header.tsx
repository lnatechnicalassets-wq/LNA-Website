"use client";

import * as React from "react";
import Link from "next/link";
import { homepageNavigationHref } from "@/components/home/homepage-section-scroll";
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
  const [activeHash, setActiveHash] = React.useState("");
  const headerRef = React.useRef<HTMLElement>(null);
  const progress = React.useRef<HTMLSpanElement>(null);
  const pathname = usePathname();
  const { header } = navigation;

  React.useEffect(() => {
    let frame = 0;
    const updateScroll = () => {
      frame = 0;
      const range = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
      if (headerRef.current) headerRef.current.dataset.condensed = String(window.scrollY > 48);
      if (progress.current) progress.current.style.transform = `scaleX(${ratio})`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateScroll);
    };
    const syncHash = () => setActiveHash(window.location.hash);
    updateScroll();
    syncHash();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [pathname]);

  const handleNavClick = (href: string) => (e: React.MouseEvent) => {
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
        setActiveHash(window.location.hash);
      }
    }
  };

  return (
    <header
      ref={headerRef}
      className={cn(
        "lna-public-header sticky top-0 z-50 w-full bg-surface-base/95 backdrop-blur-md border-b border-border-subtle shadow-xs",
        className
      )}
      role="banner"
    >
      <div className="lna-content h-16 sm:h-20 flex items-center justify-between gap-4">
        {/* Logo Brand Lockup */}
        <Link
          prefetch={false}
          href="/"
          className="flex items-center shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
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
        <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-1 lg:gap-2">
          {header.navItems.map((item) => {
            const isNews =
              item.href === "/news" &&
              (pathname === "/news" || Boolean(pathname?.startsWith("/news/")));
            const isAbout =
              item.href === "/about" &&
              (pathname === "/about" || Boolean(pathname?.startsWith("/about/")));
            const isSection =
              pathname === "/" && item.href.startsWith("/#") && item.href.slice(1) === activeHash;
            const isActive = isNews || isAbout || isSection;

            return (
              <Link
                prefetch={false}
                key={item.href}
                href={homepageNavigationHref(item.href)}
                onClick={handleNavClick(item.href)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 cursor-pointer",
                  isActive
                    ? "text-[#086477] font-bold"
                    : "text-text-secondary hover:text-primary-900 hover:bg-surface-muted rounded-lg"
                )}
              >
                {item.label}
                <span
                  className="lna-active-underline absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-primary-800"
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
            className="inline-flex h-10 items-center rounded-lg bg-primary-800 px-4 text-sm font-medium text-white shadow-xs hover:bg-primary-700"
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
            className="text-primary-900 hover:bg-surface-muted min-h-[44px] min-w-[44px]"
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
        cta={header.cta}
        organization={organization}
      />
      <span ref={progress} className="lna-scroll-progress" aria-hidden="true" />
    </header>
  );
}
