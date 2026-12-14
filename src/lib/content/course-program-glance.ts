import { courseDetailHeroCopy } from "./course-detail-hero";

/** Approved MTO section copy; counts come from campaign facts and the current roster. */
export const courseProgramGlanceCopy = {
  navigationLabel: "On this course page",
  feeLabel: "Program fee",
  enrollmentUnavailable: "Enrollment unavailable",
  navigation: {
    overview: "Overview",
    program: "At a glance",
    mentors: "Mentors",
    curriculum: "Curriculum",
    "how-it-works": "How it works",
    assessment: "Assessment",
    stories: "Stories",
    faq: "FAQ",
    fee: "Fee",
  },
  eyebrow: "Program at a glance",
  title: "Practice for the work ahead.",
  titleLead: "Practice for the",
  titleAccent: "work ahead.",
  introduction:
    "A focused, practical program to build the skills, confidence and evidence for corporate roles.",
  items: {
    sessions: {
      label: "Guided sessions",
      description: `${courseDetailHeroCopy.sessions.value} focused, 90-minute sessions with practical learning and feedback.`,
    },
    mentors: {
      label: "Industry insight",
      description: (count: number) =>
        `Learn from ${count} working ${count === 1 ? "professional" : "professionals"} across relevant roles and sectors.`,
      pending: "Industry mentors to be announced.",
    },
    practice: {
      label: "Applied casework",
      description: "Work through role plays, group cases and real workplace scenarios.",
    },
    career: {
      label: "Career evidence",
      description: "Build a stronger CV, practise interviews and use feedback to improve.",
    },
  },
} as const;
