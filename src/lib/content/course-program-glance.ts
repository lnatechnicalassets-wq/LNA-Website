import { courseDetailHeroCopy } from "./course-detail-hero";

/** MTO course detail copy. Dynamic roster counts are supplied by the page. */
export const courseProgramGlanceCopy = {
  eyebrow: "Program at a glance",
  title: "Practice for the work ahead.",
  introduction: "A focused path for graduates preparing for corporate roles.",
  items: {
    sessions: {
      label: "Sessions",
      value: courseDetailHeroCopy.sessions.value,
      subtitle: "live sessions",
      note: "90 minutes each",
      description: "Learn in focused sessions with time to practise each topic.",
    },
    mentors: {
      label: "Industry mentors",
      subtitle: "industry mentors",
      note: "Real-world perspective",
      description: "Hear from mentors working across industry roles.",
      pending: "Mentors to be announced",
    },
    practice: {
      label: "Practical learning",
      value: "Casework",
      subtitle: "learn by doing",
      note: "Practise, present, refine",
      description: "Work through role plays, group cases and presentations.",
    },
    career: {
      label: "Career readiness",
      value: "Ready",
      subtitle: "for what comes next",
      note: "Prepare with evidence",
      description: "Build CV and interview evidence, then use feedback to improve.",
    },
  },
} as const;
