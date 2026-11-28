import React, { Suspense } from "react";
import type { Metadata } from "next";
import { BrandLoading } from "@/components/public/brand-loading";
import { loadingContent } from "@/lib/content/loading";
import { getOrganizationConfig } from "@/lib/content/organization";
import { getNewsRepository } from "@/lib/content";
import { NewsArchiveView } from "./news-archive-view";

export const metadata: Metadata = {
  title: "News & Updates — Lead Nation Academy",
  description: "Partnerships, program updates, and moments from Lead Nation Academy.",
  openGraph: {
    title: "News & Updates — Lead Nation Academy",
    description: "Partnerships, program updates, and moments from Lead Nation Academy.",
  },
};

export default async function NewsArchivePage() {
  const newsRepo = getNewsRepository();
  const articles = await newsRepo.getPublishedArticles();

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
      <NewsArchiveView initialArticles={articles} />
    </Suspense>
  );
}
