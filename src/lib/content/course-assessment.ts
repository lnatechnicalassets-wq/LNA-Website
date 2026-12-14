/** Owner-selected MTO assessment concept. Criteria remain proposed; all weights/progress/art are unissued Class B demos, not policy or learner records. */
export const mtoAssessmentCopy = {
  eyebrow: "Assessment & certificate",
  title: "Show what you can do.",
  titleLead: "Show what",
  titleAccent: "you can do.",
  activityCount: (count: number) => `${count} activities`,
  assessmentIntroduction: "Four real-world assessments that reflect the skills you’ve built.",
  certificateIntroduction: "Awarded to participants who meet the completion criteria.",
  demo: {
    provenance: { class: "B", verified: false, source: "Owner-approved illustrative s6.png treatment; certificate artwork and assessment policy not finalized." },
    proposed: "Proposed",
    weightingNote: "Illustrative weightings — final policy to be confirmed.",
    weightStripLabel: "Illustrative assessment weighting: 20%, 20%, 30%, 30%. Not confirmed grading policy.",
    weightLabel: (weight: number) => `${weight}% weighting`,
    certificateDescription: "Unissued sample certificate illustration. No learner credential, signature or accreditation is represented.",
    sampleLabel: "Sample · Not issued",
    locked: "Locked",
    progressLabel: "Completion progress",
    unlockLabel: "80% to unlock",
    progressPercent: 80,
    progressDescription: "Illustrative 80% completion progress. This is not your learner progress and does not unlock a certificate.",
  },
  introduction:
    "The final assessment brings your learning together through practice and feedback.",
  assessmentLabel: "The final assessment.",
  assessments: [
    {
      number: "01",
      demoWeight: 20,
      title: "Timed reasoning",
      description: "Apply logical and analytical thinking under time pressure.",
    },
    {
      number: "02",
      demoWeight: 20,
      title: "Group case",
      description:
        "Work with a team to analyse a real business case and recommend a solution.",
    },
    {
      number: "03",
      demoWeight: 30,
      title: "Presentation",
      description:
        "Communicate your analysis and recommendation with clarity and structure.",
    },
    {
      number: "04",
      demoWeight: 30,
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
