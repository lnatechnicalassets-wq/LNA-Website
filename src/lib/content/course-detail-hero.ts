import campaign from "../../../content/home/mto-campaign.json";

/** Course-detail interface copy and previously approved campaign facts. */
export const courseDetailHeroCopy = {
  featuredMentorIds: ["mentor-syed-himyanuddin-ahmed", "mentor-mir-hasib"],
  openNow: "Open now",
  batchEnrollment: (batchNumber: number) => `Batch ${batchNumber} enrollment`,
  enrollmentOpen: "Enrollment open",
  confirmToday: "Confirm your seat today",
  sessions: {
    value: campaign.sessionCount.split(" ")[0],
    label: "Live sessions",
    detail: campaign.sessionDuration,
  },
  visits: { value: campaign.visits.split(" ")[0], label: "Industry visits" },
  skills: "Core skills",
  mentors: "Industry mentors",
  faculty: campaign.carouselLabel,
  mentorLabel: campaign.mentorLabel,
  showMentor: campaign.mentorButton,
  pause: campaign.pause,
  play: campaign.play,
  next: campaign.nextMentor,
  meetMentors: campaign.viewMentors.label,
  fee: "Program fee",
  discountedFee: "Program fee · Discounted",
  originalFee: "Original fee",
  openEnrollment: "Open for Enrollment",
  schedule: "Schedule",
  venue: "Venue",
  dates: "Dates",
  datesPending: "Dates to be announced",
  facts: "Program at a glance",
} as const;
