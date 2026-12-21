export type CourseSectionId =
  | "overview"
  | "program"
  | "mentors"
  | "curriculum"
  | "how-it-works"
  | "assessment"
  | "stories"
  | "fee"
  | "faq";

export interface CourseMetadataConfig {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImageUrl: string;
  ogImageAlt: string;
}

export interface CourseHeroFact {
  value: string;
  label: string;
  useMentorCount?: boolean;
}

export interface CourseHeroConfig {
  eyebrow: string;
  description: string;
  feeLabel: string;
  facts: CourseHeroFact[];
  scheduleFallback: string;
  confirmActionLabel: string;
  completedActionLabel: string;
  datesPendingLabel: string;
  batchLabel: (batchNumber: number) => string;
  enrollmentOpenLabel: string;
}

export interface CourseGlanceCardConfig {
  id: string;
  icon: "sessions" | "mentors" | "practice" | "career";
  label: string;
  description: string | ((mentorCount: number) => string);
}

export interface CourseGlanceConfig {
  eyebrow: string;
  feeLabel: string;
  titleLead: string;
  titleAccent: string;
  introduction: string;
  items: CourseGlanceCardConfig[];
}

export interface CourseMentorsConfig {
  initialMentorId: string;
  eyebrow: string;
  titleLead: string;
  titleAccent: string;
  introduction: string;
  carouselLabel: string;
  directoryHeading: string;
}

export type CourseWeekEntry =
  | {
      kind: "class";
      week: number;
      sessions: string;
      focus: string;
      output: string;
    }
  | {
      kind: "visit";
      week: number;
      label: string;
    };

export interface CourseCurriculumPart {
  label: string;
  range: string;
  caption: string;
  start: number;
  weeks: readonly CourseWeekEntry[];
}

export interface CourseCurriculumConfig {
  eyebrow: string;
  titleLead: string;
  titleAccent: string;
  titleTail: string;
  facts: string;
  weeksLabel: string;
  sessionLabel: string;
  weekLabel: string;
  weekPrefix: string;
  parts: readonly CourseCurriculumPart[];
}

export interface CourseAssessmentItem {
  number: string;
  demoWeight?: number;
  title: string;
  description: string;
}

export interface CourseAssessmentConfig {
  variant: "proposed-concept" | "evaluation-framework";
  eyebrow: string;
  titleLead: string;
  titleAccent: string;
  introduction: string;
  assessmentLabel: string;
  assessmentIntroduction: string;
  activityCount: (count: number) => string;
  assessments: readonly CourseAssessmentItem[];
  certificateTitle: string;
  certificateIntroduction: string;
  certificateBadge?: string;
  certificateDescription?: string;
  certificateUnlocked?: boolean;
  progressLabel?: string;
  progressStatusLabel?: string;
  progressPercent?: number;
  outcomes: readonly {
    title: string;
    description: string;
  }[];
  criteriaTitle?: string;
  criteria?: readonly string[];
  showDemoWeightStrip: boolean;
  showDemoCertificateCard: boolean;
}

export interface CourseReviewsConfig {
  eyebrow: string;
  titleLead: string;
  titleAccent: string;
  introduction: string;
  allowDemoPreview: boolean;
}

export interface CourseTuitionConfig {
  eyebrow: string;
  titleLead: string;
  titleAccent: string;
  introduction: string;
  showCampaignProjection: boolean;
  completedSummaryNote?: string;
  completedActionLabel?: string;
}

export interface CourseFaqItem {
  id: string;
  courseId?: string;
  category?: string;
  question: string;
  answer: string;
  icon: string;
  order?: number;
  published?: boolean;
}

export interface CourseFaqConfig {
  eyebrow: string;
  titleLead: string;
  titleAccent: string;
  introduction: string;
  mobileIntroduction: string;
  fallback: readonly CourseFaqItem[];
}

export interface CourseNavItem {
  id: CourseSectionId;
  domId: string;
  label: string;
}

export interface CourseDefinition {
  slug: string;
  metadata: CourseMetadataConfig;
  navigation: readonly CourseNavItem[];
  hero: CourseHeroConfig;
  glance: CourseGlanceConfig;
  mentors: CourseMentorsConfig;
  curriculum: CourseCurriculumConfig;
  hasProcessSection: boolean;
  assessment?: CourseAssessmentConfig;
  reviews?: CourseReviewsConfig;
  tuition: CourseTuitionConfig;
  faq?: CourseFaqConfig;
}
