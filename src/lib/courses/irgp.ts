import type { CourseDefinition } from "./course-definition";

export const irgpDefinition: CourseDefinition = {
  slug: "irgp",
  metadata: {
    title: "Industry Readiness Graduate Program (IRGP) | Lead Nation Academy",
    description:
      "Industry-focused offline graduate readiness program delivered in collaboration with AIUB Institute of Continuing Education (ICE) and corporate mentors.",
    canonicalUrl: "https://www.lnabd.org/courses/irgp",
    ogImageUrl: "https://www.lnabd.org/images/irgp/aiub-classroom-1.jpeg",
    ogImageAlt:
      "Industry Readiness Graduate Program (IRGP) orientation and classroom session at AIUB ICE",
  },
  navigation: [
    { id: "overview", domId: "course-overview", label: "Overview" },
    { id: "program", domId: "course-glance", label: "At a glance" },
    { id: "mentors", domId: "course-mentors", label: "Mentors" },
    { id: "curriculum", domId: "course-curriculum", label: "Curriculum" },
    { id: "assessment", domId: "course-assessment", label: "Assessment" },
    { id: "stories", domId: "course-stories", label: "Cohort voices" },
    { id: "fee", domId: "course-tuition", label: "Program status" },
  ],
  hero: {
    eyebrow: "Industry readiness",
    description:
      "Delivered offline in collaboration with AIUB ICE and industry leaders through practical simulations, mentorship and a structured evaluation framework.",
    feeLabel: "Program status",
    facts: [
      { value: "16", label: "Weekly modules" },
      { value: "40", label: "Batch 1 cohort" },
      { value: "8", label: "Industry mentors", useMentorCount: true },
    ],
    scheduleFallback: "16 weekly modules · Offline",
    confirmActionLabel: "Enroll in IRGP",
    completedActionLabel: "Completed Program · IRGP",
    datesPendingLabel: "Dates announced soon",
    batchLabel: (batchNumber) => `IRGP Batch ${batchNumber}`,
    enrollmentOpenLabel: "Open for enrollment",
  },
  glance: {
    eyebrow: "Program at a glance",
    feeLabel: "Program status",
    titleLead: "Industry-focused",
    titleAccent: "readiness.",
    introduction:
      "An offline university-industry initiative bridging academic study and real corporate expectations.",
    items: [
      {
        id: "modules",
        icon: "sessions",
        label: "16 weekly modules",
        description:
          "Structured offline sessions from workplace communication and operations to executive simulation.",
      },
      {
        id: "mentors",
        icon: "mentors",
        label: "Executive mentorship",
        description: (count) =>
          count > 0
            ? `Guided by ${count} industry leaders and founders from leading Bangladeshi enterprises.`
            : "Guided by experienced industry directors and corporate leaders.",
      },
      {
        id: "practice",
        icon: "practice",
        label: "Real corporate cases",
        description:
          "Scenario-based training, cross-module reviews and mock boardroom simulations.",
      },
      {
        id: "career",
        icon: "career",
        label: "Evaluation & showcase",
        description:
          "Written assessment, executive viva voce and screening-based hiring showcase with partner employers.",
      },
    ],
  },
  mentors: {
    initialMentorId: "mentor-shahnawaj-chowdhury",
    eyebrow: "Industry faculty",
    titleLead: "Meet the",
    titleAccent: "mentors",
    introduction:
      "Learn from CEOs, founders and functional directors across banking, logistics, FMCG and technology.",
    carouselLabel: "IRGP mentor carousel",
    directoryHeading: "Explore IRGP mentors",
  },
  curriculum: {
    eyebrow: "Documented syllabus",
    titleLead: "16 weeks of",
    titleAccent: "industry",
    titleTail: " preparation.",
    facts: "16 weekly modules · Offline at AIUB ICE, Banani",
    weeksLabel: "Weeks",
    sessionLabel: "Module",
    weekLabel: "Week",
    weekPrefix: "W",
    parts: [
      {
        label: "Part one",
        range: "01–08",
        caption: "Core Business Foundations",
        start: 1,
        weeks: [
          {
            kind: "class",
            week: 1,
            sessions: "01",
            focus: "Communication & Networking",
            output: "Professional correspondence, active listening & relationship management.",
          },
          {
            kind: "class",
            week: 2,
            sessions: "02",
            focus: "Operations & Workflow Management",
            output: "SOPs, cross-departmental workflows & process execution.",
          },
          {
            kind: "class",
            week: 3,
            sessions: "03",
            focus: "Customer Experience (CX)",
            output: "Customer journey mapping, retention & issue resolution.",
          },
          {
            kind: "class",
            week: 4,
            sessions: "04",
            focus: "Basic Finance & Budgeting",
            output: "Financial statements, departmental budgets & ROI metrics.",
          },
          {
            kind: "class",
            week: 5,
            sessions: "05",
            focus: "Sales Techniques & Strategies",
            output: "Consultative B2B/B2C selling, pitching & pipeline management.",
          },
          {
            kind: "class",
            week: 6,
            sessions: "06",
            focus: "Marketing & Branding Basics",
            output: "Brand architecture, integrated campaigns & market positioning.",
          },
          {
            kind: "class",
            week: 7,
            sessions: "07",
            focus: "Tools for Professionals",
            output: "Office productivity suites, data dashboards & collaboration tools.",
          },
          {
            kind: "class",
            week: 8,
            sessions: "08",
            focus: "Entrepreneurship & Startup Basics",
            output: "Business model canvas, market validation & startup agility.",
          },
        ],
      },
      {
        label: "Part two",
        range: "09–16",
        caption: "Leadership, Simulation & Evaluation",
        start: 9,
        weeks: [
          {
            kind: "class",
            week: 9,
            sessions: "09",
            focus: "Technology in Business",
            output: "Enterprise software, cloud basics, cybersecurity & workplace AI.",
          },
          {
            kind: "class",
            week: 10,
            sessions: "10",
            focus: "Personal Branding & Career Growth",
            output: "LinkedIn optimization, executive presence & career roadmapping.",
          },
          {
            kind: "class",
            week: 11,
            sessions: "11",
            focus: "Communication for Leadership",
            output: "Difficult conversations, leading syndicates & accountability.",
          },
          {
            kind: "class",
            week: 12,
            sessions: "12",
            focus: "Presentation Skills & Public Speaking",
            output: "Structured slide decks, stage delivery & executive Q&A.",
          },
          {
            kind: "class",
            week: 13,
            sessions: "13",
            focus: "Comprehensive Review & Case Simulation",
            output: "Mock boardroom simulations & mentor feedback roundtables.",
          },
          {
            kind: "class",
            week: 14,
            sessions: "14",
            focus: "Evaluation & Assessment (Written Exam)",
            output: "Comprehensive written assessment & business case analysis.",
          },
          {
            kind: "class",
            week: 15,
            sessions: "15",
            focus: "Evaluation & Viva Voce",
            output: "One-on-one executive viva & portfolio review by industry jury.",
          },
          {
            kind: "class",
            week: 16,
            sessions: "16",
            focus: "Graduation & Placement Showcase",
            output: "Graduation ceremony & screening-based corporate interviews.",
          },
        ],
      },
    ],
  },
  hasProcessSection: false,
  assessment: {
    variant: "evaluation-framework",
    eyebrow: "Evaluation & graduation",
    titleLead: "Structured",
    titleAccent: "evaluation.",
    introduction:
      "IRGP concludes with a three-stage academic and industry evaluation leading to joint certification.",
    assessmentLabel: "Evaluation milestones",
    assessmentIntroduction: "Documented evaluation stages completed in Weeks 13 to 16 of Batch 1.",
    activityCount: (count) => `${count} milestones`,
    assessments: [
      {
        number: "01",
        title: "Case Simulation",
        description: "Cross-module review, mock boardroom cases and mentor feedback roundtables.",
      },
      {
        number: "02",
        title: "Written Assessment",
        description: "Comprehensive written examination and structured business case analysis.",
      },
      {
        number: "03",
        title: "Executive Viva Voce",
        description: "One-on-one viva interview and portfolio evaluation by an industry jury.",
      },
      {
        number: "04",
        title: "Graduation Showcase",
        description: "Formal graduation and screening-based corporate interview showcase.",
      },
    ],
    certificateTitle: "Joint Graduation Certification",
    certificateIntroduction:
      "Joint graduation certification from AIUB Institute of Continuing Education (ICE) & Lead Nation Academy.",
    certificateBadge: "AIUB ICE × LNA",
    certificateDescription:
      "Joint graduation certification from AIUB Institute of Continuing Education (ICE) and Lead Nation Academy.",
    certificateUnlocked: true,
    progressLabel: "Cohort 1 completion",
    progressStatusLabel: "Completed",
    progressPercent: 100,
    criteriaTitle: "Graduation criteria",
    criteria: [
      "Complete 16 weekly executive modules",
      "Submit case simulation and written assessment",
      "Complete executive viva voce with industry jury",
    ],
    outcomes: [
      {
        title: "Joint institutional recognition",
        description: "Awarded upon completing curriculum attendance and evaluation milestones.",
      },
      {
        title: "Screening-based placement gateway",
        description: "Graduates who pass screening gain access to partner interview opportunities.",
      },
    ],
    showDemoWeightStrip: false,
    showDemoCertificateCard: false,
  },
  reviews: {
    eyebrow: "Cohort voices",
    titleLead: "Documented",
    titleAccent: "IRGP feedback.",
    introduction:
      "Verified participant reflections from Lead Nation Academy's Industry Readiness Graduate Program.",
    allowDemoPreview: false,
  },
  tuition: {
    eyebrow: "Program status",
    titleLead: "IRGP",
    titleAccent: "Batch 1",
    introduction:
      "IRGP Batch 1 has been completed at AIUB Institute of Continuing Education (ICE), Banani, Dhaka.",
    showCampaignProjection: false,
    completedSummaryNote:
      "Batch 1 (40 participants) has completed all 16 weekly modules and evaluation milestones.",
    completedActionLabel: "Explore open programs",
  },
};
