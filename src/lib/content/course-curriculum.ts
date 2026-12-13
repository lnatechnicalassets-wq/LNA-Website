/** Proposed MTO delivery plan supplied by the program owner. Visit dates and hosts are unconfirmed. */
export const mtoCurriculumCopy = {
  eyebrow: "Proposed delivery plan",
  title: "The work ahead, week by week.",
  facts: "8 weeks · 16 live sessions · 2 industry visits",
  sessionLabel: "Sessions",
  weekLabel: "Week",
  weekPrefix: "W",
  parts: [
    {
      label: "Part one",
      range: "01–04",
      start: 1,
      weeks: [
        {
          kind: "class",
          week: 1,
          sessions: "01–03",
          focus: "Professional conduct and career positioning",
          output: "Prepare a handover note and a targeted CV.",
        },
        {
          kind: "class",
          week: 2,
          sessions: "04–06",
          focus: "Personal introduction and commercial judgement",
          output: "Present a customer offer with a margin calculation.",
        },
        {
          kind: "class",
          week: 3,
          sessions: "07–09",
          focus: "Business communication and focus",
          output: "Brief a manager and prioritise an inbox.",
        },
        { kind: "visit", week: 4, label: "Industry visit 1" },
      ],
    },
    {
      label: "Part two",
      range: "05–08",
      start: 5,
      weeks: [
        {
          kind: "class",
          week: 5,
          sessions: "10–12",
          focus: "Execution and digital tools",
          output: "Build a work tracker, an Excel analysis and a decision brief.",
        },
        {
          kind: "class",
          week: 6,
          sessions: "13–14",
          focus: "Interview practice",
          output: "Prepare competency evidence and repeat a mock interview.",
        },
        {
          kind: "class",
          week: 7,
          sessions: "15–16",
          focus: "Assessment centre",
          output: "Complete timed tests, a group case, a presentation and a panel interview.",
        },
        { kind: "visit", week: 8, label: "Industry visit 2" },
      ],
    },
  ],
} as const;
