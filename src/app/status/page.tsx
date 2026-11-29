import React, { Suspense } from "react";
import type { Metadata } from "next";
import { BrandLoading } from "@/components/public/brand-loading";
import { loadingContent } from "@/lib/content/loading";
import { getOrganizationConfig } from "@/lib/content/organization";
import { getEnrollmentRuntimeConfig } from "@/server/enrollment/config";
import { StatusLookupView } from "./status-lookup-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Find My Application — Lead Nation Academy",
  description:
    "Check your Lead Nation Academy program application status through a secure email link.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  openGraph: {
    title: "Find My Application — Lead Nation Academy",
    description:
      "Check your Lead Nation Academy program application status through a secure email link.",
  },
};

export default function ApplicationStatusPage() {
  const runtime = getEnrollmentRuntimeConfig();
  const organization = getOrganizationConfig();

  return (
    <Suspense
      fallback={
        <BrandLoading
          name={getOrganizationConfig().name}
          message={loadingContent.page}
          logo={loadingContent.logo}
        />
      }
    >
      <StatusLookupView
        enabled={runtime.statusLookupEnabled && runtime.emailDispatchMode === "live"}
        receiptBranding={{ name: organization.name, email: organization.email, phone: organization.phone, logo: loadingContent.logo }}
      />
    </Suspense>
  );
}
