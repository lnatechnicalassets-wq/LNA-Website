import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { PublicShell } from "@/components/public";
import { BrandLoading } from "@/components/public/brand-loading";
import { MtoFreeSessionPopupController } from "@/components/public/mto-free-session-popup-controller";
import { PublicLoadingProvider } from "@/components/public/public-loading-controller";
import { loadingContent } from "@/lib/content/loading";
import { getOrganizationConfig } from "@/lib/content/organization";
import "@/styles/globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Lead Nation Academy | LNA",
  description: "Official rebuild of lnabd.org for Lead Nation Academy.",
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.png?v=2", type: "image/png", sizes: "48x48" },
      { url: "/icon.png?v=2", type: "image/png", sizes: "96x96" },
    ],
    shortcut: [{ url: "/favicon.ico?v=2" }],
    apple: [{ url: "/apple-icon.png?v=2", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} data-scroll-behavior="smooth">
      <body>
        <BrandLoading
          name={getOrganizationConfig().name}
          message={loadingContent.opening}
          logo={loadingContent.logo}
        />
        <noscript>
          <style>{"#lna-opening-screen{display:none!important}"}</style>
        </noscript>
        <PublicLoadingProvider message={loadingContent.page} slowMessage={loadingContent.slow}>
          <PublicShell>{children}</PublicShell>
          <MtoFreeSessionPopupController />
        </PublicLoadingProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
