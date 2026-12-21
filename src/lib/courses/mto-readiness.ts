import { mtoAssessmentCopy } from "@/lib/content/course-assessment";
import { mtoCampaignProgress } from "@/lib/content/course-campaign-progress";
import { mtoCurriculumCopy } from "@/lib/content/course-curriculum";
import { courseDetailHeroCopy } from "@/lib/content/course-detail-hero";
import { mtoFaqCopy, mtoTuitionCopy } from "@/lib/content/course-faq-tuition";
import { mtoIrgpReviewsCopy } from "@/lib/content/course-irgp-reviews";
import { courseMentorShowcaseCopy } from "@/lib/content/course-mentor-showcase";
import { courseProgramGlanceCopy } from "@/lib/content/course-program-glance";
import type { CourseDefinition } from "./course-definition";

export const mtoReadinessDefinition: CourseDefinition = {
  slug: "mto-readiness",
  metadata: {
    title: "MTO Readiness Program | Lead Nation Academy",
    description:
      "Prepare for Management Trainee Officer roles with 16 live sessions, 2 industry visits, aptitude-test practice, case interviews and industry mentorship.",
    canonicalUrl: "https://www.lnabd.org/courses/mto-readiness",
    ogImageUrl: "https://www.lnabd.org/images/social/mto-readiness-og.jpg",
    ogImageAlt: "MTO Readiness Program by Lead Nation Academy featuring five industry mentors",
  },
  navigation: [
    {
      id: "overview",
      domId: "course-overview",
      label: courseProgramGlanceCopy.navigation.overview,
    },
    { id: "program", domId: "course-glance", label: courseProgramGlanceCopy.navigation.program },
    { id: "mentors", domId: "course-mentors", label: courseProgramGlanceCopy.navigation.mentors },
    {
      id: "curriculum",
      domId: "course-curriculum",
      label: courseProgramGlanceCopy.navigation.curriculum,
    },
    {
      id: "how-it-works",
      domId: "course-how-it-works",
      label: courseProgramGlanceCopy.navigation["how-it-works"],
    },
    {
      id: "assessment",
      domId: "course-assessment",
      label: courseProgramGlanceCopy.navigation.assessment,
    },
    { id: "stories", domId: "course-stories", label: courseProgramGlanceCopy.navigation.stories },
    { id: "fee", domId: "course-tuition", label: courseProgramGlanceCopy.navigation.fee },
    { id: "faq", domId: "course-faq", label: courseProgramGlanceCopy.navigation.faq },
  ],
  hero: {
    eyebrow: "Career readiness",
    description: courseDetailHeroCopy.description,
    feeLabel: courseDetailHeroCopy.fee,
    facts: [
      { value: courseDetailHeroCopy.sessions.value, label: courseDetailHeroCopy.sessions.label },
      { value: courseDetailHeroCopy.visits.value, label: courseDetailHeroCopy.visits.label },
      {
        value: "5",
        label: courseDetailHeroCopy.mentors,
        useMentorCount: true,
      },
    ],
    scheduleFallback: "16 sessions · 1.5h each",
    confirmActionLabel: courseDetailHeroCopy.confirmToday,
    completedActionLabel: "Completed Batch",
    datesPendingLabel: courseDetailHeroCopy.datesPending,
    batchLabel: courseDetailHeroCopy.batchEnrollment,
    enrollmentOpenLabel: courseDetailHeroCopy.enrollmentOpen,
  },
  glance: {
    eyebrow: courseProgramGlanceCopy.eyebrow,
    feeLabel: courseProgramGlanceCopy.feeLabel,
    titleLead: courseProgramGlanceCopy.titleLead,
    titleAccent: courseProgramGlanceCopy.titleAccent,
    introduction: courseProgramGlanceCopy.introduction,
    items: [
      {
        id: "sessions",
        icon: "sessions",
        label: courseProgramGlanceCopy.items.sessions.label,
        description: courseProgramGlanceCopy.items.sessions.description,
      },
      {
        id: "mentors",
        icon: "mentors",
        label: courseProgramGlanceCopy.items.mentors.label,
        description: (count) =>
          count > 0
            ? courseProgramGlanceCopy.items.mentors.description(count)
            : courseProgramGlanceCopy.items.mentors.pending,
      },
      {
        id: "practice",
        icon: "practice",
        label: courseProgramGlanceCopy.items.practice.label,
        description: courseProgramGlanceCopy.items.practice.description,
      },
      {
        id: "career",
        icon: "career",
        label: courseProgramGlanceCopy.items.career.label,
        description: courseProgramGlanceCopy.items.career.description,
      },
    ],
  },
  mentors: {
    initialMentorId: courseMentorShowcaseCopy.initialMentorId,
    eyebrow: courseMentorShowcaseCopy.eyebrow,
    titleLead: courseMentorShowcaseCopy.titleLead,
    titleAccent: courseMentorShowcaseCopy.titleAccent,
    introduction: courseMentorShowcaseCopy.introduction,
    carouselLabel: courseMentorShowcaseCopy.carouselLabel,
    directoryHeading: courseMentorShowcaseCopy.directoryHeading,
  },
  curriculum: {
    eyebrow: mtoCurriculumCopy.eyebrow,
    titleLead: mtoCurriculumCopy.titleLead,
    titleAccent: mtoCurriculumCopy.titleAccent,
    titleTail: mtoCurriculumCopy.titleTail,
    facts: mtoCurriculumCopy.facts,
    weeksLabel: mtoCurriculumCopy.weeksLabel,
    sessionLabel: mtoCurriculumCopy.sessionLabel,
    weekLabel: mtoCurriculumCopy.weekLabel,
    weekPrefix: mtoCurriculumCopy.weekPrefix,
    parts: mtoCurriculumCopy.parts,
  },
  hasProcessSection: true,
  assessment: {
    variant: "proposed-concept",
    eyebrow: mtoAssessmentCopy.eyebrow,
    titleLead: mtoAssessmentCopy.titleLead,
    titleAccent: mtoAssessmentCopy.titleAccent,
    introduction: mtoAssessmentCopy.introduction,
    assessmentLabel: mtoAssessmentCopy.assessmentLabel,
    assessmentIntroduction: mtoAssessmentCopy.assessmentIntroduction,
    activityCount: mtoAssessmentCopy.activityCount,
    assessments: mtoAssessmentCopy.assessments,
    certificateTitle: mtoAssessmentCopy.certificateTitle,
    certificateIntroduction: mtoAssessmentCopy.certificateIntroduction,
    outcomes: mtoAssessmentCopy.outcomes,
    criteriaTitle: mtoAssessmentCopy.criteriaLabel,
    criteria: mtoAssessmentCopy.criteria,
    showDemoWeightStrip: true,
    showDemoCertificateCard: true,
  },
  reviews: {
    eyebrow: mtoIrgpReviewsCopy.eyebrow,
    titleLead: mtoIrgpReviewsCopy.titleLead,
    titleAccent: mtoIrgpReviewsCopy.titleAccent,
    introduction: mtoIrgpReviewsCopy.introduction,
    allowDemoPreview: true,
  },
  tuition: {
    eyebrow: mtoTuitionCopy.heading,
    titleLead: mtoTuitionCopy.titleLead,
    titleAccent: mtoTuitionCopy.titleAccent,
    introduction: mtoTuitionCopy.introduction,
    showCampaignProjection: mtoCampaignProgress.enabled,
  },
  faq: {
    eyebrow: mtoFaqCopy.eyebrow,
    titleLead: mtoFaqCopy.titleLead,
    titleAccent: mtoFaqCopy.titleAccent,
    introduction: mtoFaqCopy.introduction,
    mobileIntroduction: mtoFaqCopy.mobileIntroduction,
    fallback: mtoFaqCopy.fallback.map((item) => ({
      id: item.id,
      courseId: "mto-readiness",
      category: "MTO Readiness",
      question: item.question,
      answer: item.answer,
      icon: item.icon,
      order: 0,
      published: true,
      provenance: {
        class: "B",
        verified: false,
        source: "MTO public fallback FAQ copy",
        verifiedBy: null,
        verifiedOn: null,
      },
    })),
  },
};
