import React, { Suspense, use } from "react";
import { getHomeRepository, getCourseRepository, getBatchRepository } from "@/lib/content";
import type { Batch, Course, Mentor } from "@/lib/content";
import { LoadingState } from "@/components/ui/loading-state";
import { loadingContent } from "@/lib/content/loading";
import { HomepageSectionScroll } from "@/components/home/homepage-section-scroll";
import {
  PartnersSection,
  CoursesSection,
  ReviewsSection,
  InternshipsSection,
  ContactSection,
  MentorQuickViewProvider,
} from "@/components/home";
import { HomepageMentorGallery } from "@/components/home/homepage-mentor-editorial";
import { MtoCampaignHero } from "@/components/home/hero/mto-campaign-hero";
import { mtoCampaign, mtoPortraitFraming } from "@/lib/content/mto-campaign";
import { getPublicMentors } from "@/server/catalog/mentors";
import { getArchivedCatalogSlugs } from "@/server/catalog/visibility";
import { getPublicCatalogFromSupabase } from "@/server/enrollment/service";
import { hasConfiguredSupabaseServerEnv } from "@/server/supabase/clients";
import { getPublicPartners } from "@/server/catalog/partners";
import layers from "./homepage-layer.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lead Nation Academy | Professional Education in Bangladesh",
  description:
    "Premium offline executive development masterclasses and leadership programs in Dhaka, Bangladesh. Designed for directors, C-level executives, and enterprise leaders.",
};

type Catalog = { courses: Course[]; batches: Batch[] };

async function loadHomepageFixtureCatalog(): Promise<Catalog> {
  const [courses, batches, archived] = await Promise.all([
    getCourseRepository().getAllCourses(),
    getBatchRepository().getAllBatches(),
    getArchivedCatalogSlugs(),
  ]);

  return {
    courses: courses.filter((course) => !archived.courses.has(course.id)),
    batches: batches.filter(
      (batch) => !archived.courses.has(batch.courseId) && !archived.batches.has(batch.id)
    ),
  };
}

function HomepagePartners({ partners }: { partners: ReturnType<typeof getPublicPartners> }) {
  return <PartnersSection partners={use(partners)} />;
}

function HomepageCourses({ data }: { data: Promise<readonly [Catalog, Mentor[]]> }) {
  const [{ courses, batches }, mentors] = use(data);
  return (
    <>
      <CoursesSection courses={courses} batches={batches} mentors={mentors} />
      <HomepageSectionScroll id="courses" />
    </>
  );
}

function HomepageMentors({ mentors }: { mentors: Promise<Mentor[]> }) {
  return (
    <>
      <HomepageMentorGallery mentors={use(mentors)} />
      <HomepageSectionScroll id="mentors" />
    </>
  );
}

function HomepageStories({ data }: { data: ReturnType<typeof loadHomepageStories> }) {
  const { reviews, irgpData, internships, contactConfig } = use(data);
  return (
    <>
      <ReviewsSection reviews={reviews} irgpData={irgpData} />
      <InternshipsSection internships={internships} />
      <HomepageSectionScroll id="internships" />
      <ContactSection config={contactConfig} />
      <HomepageSectionScroll id="contact" />
    </>
  );
}

function HomepageSkeleton({ kind }: { kind: "partners" | "courses" | "mentors" | "stories" }) {
  const anchorId = kind === "courses" || kind === "mentors" ? kind : undefined;
  return (
    <LoadingState message={loadingContent[kind]}>
      <div id={anchorId} className="homepage-skeleton scroll-mt-20" data-kind={kind}>
        {kind === "stories" && (
          <>
            <span id="internships" className="scroll-mt-20" aria-hidden="true" />
            <span id="contact" className="scroll-mt-20" aria-hidden="true" />
          </>
        )}
        <div className="lna-content">
          <div className="homepage-skeleton-heading" />
          <div className="homepage-skeleton-tiles">
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </LoadingState>
  );
}

async function loadHomepageStories() {
  const home = getHomeRepository();
  const [reviews, irgpData, internships, contactConfig] = await Promise.all([
    home.getReviews(),
    home.getIrgpData(),
    home.getInternships(),
    home.getContactConfig(),
  ]);
  return { reviews, irgpData, internships, contactConfig };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ section?: string | string[] }>;
} = {}) {
  const params = await searchParams;
  const prioritizeMentors = params?.section === "mentors";
  const catalog = hasConfiguredSupabaseServerEnv()
    ? getPublicCatalogFromSupabase().catch(() => ({ courses: [], batches: [] }))
    : loadHomepageFixtureCatalog();
  const mentors = getPublicMentors();
  const partners = getPublicPartners();
  const courseSection = Promise.all([catalog, mentors] as const);
  const mentorSection = prioritizeMentors ? mentors : catalog.then(() => mentors);
  const stories = loadHomepageStories();

  return (
    <MentorQuickViewProvider>
      <div className="flex flex-col bg-surface-base" data-lna-streaming>
        <MtoCampaignHero
          campaign={mtoCampaign}
          framing={mtoPortraitFraming}
          className={layers.pinnedHero}
        />
        <div className={`${layers.contentLayer} ${layers.firstLayer}`}>
          <Suspense fallback={<HomepageSkeleton kind="partners" />}>
            <div className="homepage-streamed">
              <HomepagePartners partners={partners} />
            </div>
          </Suspense>
        </div>
        <div className={layers.contentLayer}>
          <Suspense fallback={<HomepageSkeleton kind="courses" />}>
            <div className="homepage-streamed">
              <HomepageCourses data={courseSection} />
            </div>
          </Suspense>
        </div>
        <div className={layers.contentLayer}>
          <Suspense fallback={<HomepageSkeleton kind="mentors" />}>
            <div className="homepage-streamed">
              <HomepageMentors mentors={mentorSection} />
            </div>
          </Suspense>
        </div>
        <div className={layers.contentLayer}>
          <Suspense fallback={<HomepageSkeleton kind="stories" />}>
            <div className="homepage-streamed">
              <HomepageStories data={stories} />
            </div>
          </Suspense>
        </div>
      </div>
    </MentorQuickViewProvider>
  );
}
