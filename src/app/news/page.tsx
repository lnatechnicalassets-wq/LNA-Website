import React, { Suspense } from "react";
import type { Metadata } from "next";
import { LoadingState } from "@/components/ui/loading-state";
import { loadingContent } from "@/lib/content/loading";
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
    <Suspense fallback={<LoadingState message={loadingContent.page} />}>
      <NewsArchiveView initialArticles={articles} />
    </Suspense>
  );
}
