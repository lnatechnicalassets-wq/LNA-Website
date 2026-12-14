import contactConfig from "../../../content/home/contact.json";
import type { ContactConfig } from "./contact";

const faqContact: Pick<ContactConfig, "email" | "phone" | "phoneDisplay" | "whatsapp" | "officeHours" | "visibility"> = contactConfig;
const configuredWhatsApp = faqContact.whatsapp?.trim();
const whatsappHref = configuredWhatsApp?.startsWith("https://wa.me/")
  ? configuredWhatsApp
  : configuredWhatsApp && /^\+?[\d ()-]{8,24}$/.test(configuredWhatsApp)
    ? `https://wa.me/${configuredWhatsApp.replace(/\D/g, "")}`
    : null;

// Public fallback guidance only; uncertain recording/certificate terms defer to admissions.
export const mtoFaqCopy = {
  eyebrow: "FAQ",
  title: "Common questions, clear answers.",
  titleLead: "Common questions,",
  titleAccent: "clear answers.",
  introduction: "Quick answers to the things people ask before joining.",
  mobileIntroduction: "Quick answers before joining.",
  askAdmissions: "Ask admissions",
  askAdmissionsHref: "/#contact",
  support: {
    title: "Need more help?",
    introduction: "Talk to our admissions team.",
    hoursLabel: "Support hours",
    hours: faqContact.visibility.showHours ? faqContact.officeHours : null,
    actions: [
      { id: "whatsapp", label: "WhatsApp", mobileLabel: "WhatsApp", detail: whatsappHref ? "Chat with admissions" : "Link pending", href: whatsappHref },
      ...(faqContact.visibility.showPhone ? [{ id: "call", label: "Call us", mobileLabel: "Call", detail: faqContact.phoneDisplay, href: `tel:${faqContact.phone}` }] : []),
      ...(faqContact.visibility.showEmail ? [{ id: "email", label: "Email us", mobileLabel: "Email", detail: faqContact.email, href: `mailto:${faqContact.email}` }] : []),
    ],
  },
  fallback: [
    {
      id: "mto-structure",
      icon: "calendar",
      question: "How is the program structured?",
      answer: "Eight weeks include 16 live sessions and two industry visits.",
    },
    {
      id: "mto-classes",
      icon: "laptop",
      question: "Are classes live or recorded?",
      answer: "The program includes 16 live sessions. Recording availability is not confirmed here; please ask admissions before enrolling.",
    },
    {
      id: "mto-assessment",
      icon: "users",
      question: "What is the final assessment?",
      answer: "The final assessment includes timed reasoning, a group case, a presentation and a panel interview.",
    },
    {
      id: "mto-certificate",
      icon: "award",
      question: "How do I get the certificate?",
      answer: "Completion criteria remain proposed. Admissions can confirm the final requirements and certificate-issuing timeline.",
    },
    {
      id: "mto-career",
      icon: "briefcase",
      question: "Does it guarantee a job or placement?",
      answer: "This page does not promise a job or placement. Ask admissions to clarify the career support included before you enroll.",
    },
    {
      id: "mto-payment",
      icon: "credit-card",
      question: "How can I enroll and pay?",
      answer: "Choose an eligible batch and follow the enrollment steps shown on this page. Online availability and payment options depend on the current batch and checkout status. After securing your seat, join the classroom to find materials and assignments in one place.",
    },
  ],
} as const;

export const mtoTuitionCopy = {
  heading: "Tuition & enrollment",
  titleLead: "Your next step",
  titleAccent: "starts here.",
  introduction: "Program fee, batch details, and enrollment at a glance.",
  feeLabel: "Program fee",
  detailsLabel: "Batch details",
  sessionsLabel: "Sessions",
  datesLabel: "Batch dates",
  datesPending: "Dates to be announced",
  compareDates: "Compare dates by batch",
  batchPending: "Batch details to be announced",
  batchName: (number: number) => `MTO Readiness Batch ${number}`,
  availableBatches: "Available MTO batches",
  availabilityLabel: "Batch availability",
  occupiedSeats: (count: number) => `${count} seats filled or held`,
  capacitySummary: (count: number, capacity: number, batchNumber?: number) => `${count} of ${capacity} seats${batchNumber ? ` · Batch ${batchNumber}` : ""}`,
  occupancyLabel: "Seats filled or temporarily held",
  occupancyNote: "Includes confirmed seats and active holds.",
  venueLabel: "Venue",
  seatsLabel: "Seats remaining",
  previousFeeLabel: "Previous fee",
  savings: (amount: string, exactPercent?: string) => `Save ${amount}${exactPercent ? ` (${exactPercent}% off)` : ""}`,
  discountApplied: "Batch discount applied",
  pricingPending: "Batch pricing is pending.",
  freeBatch: "This batch has no tuition charge.",
  includesLabel: "Program includes",
  inclusions: ["Live classes with mentors", "Practice & feedback", "Practical assessments", "Proposed certificate of completion"],
  confirmSeat: "Confirm your seat",
  chooseBatch: "Choose your batch",
} as const;
