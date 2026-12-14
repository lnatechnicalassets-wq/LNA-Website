/** MTO enrolment-to-completion path approved for the course page. */
export const mtoHowItWorksCopy = {
  eyebrow: "How it works",
  title: "From enrolment to completion.",
  titleLead: "From enrolment to",
  titleAccent: "completion.",
  academyLogoSrc: "/images/brand/logo-crest.png",
  academyShortName: "LNA",
  phaseDescription: (label: string, first: string, last: string) => `${label}: steps ${first} to ${last}`,
  introduction: "Seven steps, from securing your seat to completing the program.",
  phases: [
    {
      label: "Join",
      tone: "join",
      description: "Get set up and access your learning space.",
      steps: [
        { number: "01", title: "Secure your seat", detail: "Choose your batch and complete your application.", brand: "bKash", brandTone: "bkash" },
        { number: "02", title: "Join the classroom", detail: "Find materials and assignments in one place.", brand: "Google Classroom", brandTone: "classroom" },
      ],
    },
    {
      label: "Learn & practise",
      tone: "learn",
      description: "Build skills through live learning and practical work.",
      steps: [
        { number: "03", title: "Attend live sessions", detail: "Learn in 16 live sessions and take part in two industry visits.", brand: "Google Meet", brandTone: "meet" },
        { number: "04", title: "Complete assessments", detail: "Work through cases, briefs and presentations.", brand: "Lead Nation Academy", brandTone: "academy" },
      ],
    },
    {
      label: "Move forward",
      tone: "forward",
      description: "Turn your learning into career-ready assets and a certificate.",
      steps: [
        { number: "05", title: "Build a recruiter-ready CV", detail: "Prepare a targeted CV for your next role.", brand: "Canva", brandTone: "canva" },
        { number: "06", title: "Get a recommendation letter", detail: "Receive a mentor recommendation for applications.", brand: "Lead Nation Academy", brandTone: "academy" },
        { number: "07", title: "Earn your certificate", detail: "Complete the program and receive your certificate.", brand: "Lead Nation Academy", brandTone: "academy" },
      ],
    },
  ],
} as const;
