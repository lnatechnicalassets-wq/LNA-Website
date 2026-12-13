/** Owner-selected MTO assessment concept B. Criteria remain proposed. */
export const mtoAssessmentCopy = {
  eyebrow: "Assessment & certificate",
  title: "Show what you can do.",
  introduction:
    "The final assessment brings your learning together through practice and feedback.",
  assessmentLabel: "The final assessment.",
  assessments: [
    {
      number: "01",
      title: "Timed reasoning",
      description: "Apply logical and analytical thinking under time pressure.",
    },
    {
      number: "02",
      title: "Group case",
      description:
        "Work with a team to analyse a real business case and recommend a solution.",
    },
    {
      number: "03",
      title: "Presentation",
      description:
        "Communicate your analysis and recommendation with clarity and structure.",
    },
    {
      number: "04",
      title: "Panel interview",
      description:
        "Discuss your approach, decisions and learning with an academy panel.",
    },
  ],
  certificateTitle: "Certificate of completion",
  criteriaLabel: "Proposed completion criteria",
  criteria: [
    "Attend 14 of 16 sessions",
    "Participate in both final sessions",
    "Submit the portfolio and action plan",
  ],
  outcomesLabel: "After the assessment",
  outcomes: [
    {
      title: "Individual feedback",
      description: "Receive focused feedback on your performance and areas to develop.",
    },
    {
      title: "16-week action plan",
      description: "Leave with a practical plan to build on what you’ve learned.",
    },
  ],
} as const;
