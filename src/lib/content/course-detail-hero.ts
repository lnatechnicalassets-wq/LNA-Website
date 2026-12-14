import campaign from "../../../content/home/mto-campaign.json";

/** Course-detail interface copy and previously approved campaign facts. */
export const courseDetailHeroCopy = {
  featuredMentorIds: [
    "mentor-anubhab-rahman",
    "mentor-mir-hasib",
    "mentor-mohammad-salekeen-ibrahim",
  ],
  description:
    "Prepare for aptitude tests, case interviews, and assessment centres through practical learning and industry mentorship.",
  viewCurriculum: "View curriculum",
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

/** Source-specific framing of the existing transparent originals. Rects are source pixels,
 * not output sizes: the CSS crop preserves each image's original aspect ratio.
 * A replacement file must be reviewed rather than inheriting an unrelated calibration.
 */
export const courseHeroPortraitFrames: Record<
  string,
  {
    sources: readonly string[];
    sourceWidth: number;
    sourceHeight: number;
    crop: readonly [number, number, number, number];
  }
> = {
  "mentor-anubhab-rahman": {
    sources: [
      "/images/mentors/anubhab-rahman.png",
      "/images/mentors/anubhab-rahman-v2.png",
      "/images/mentors/anubhab-rahman-v3.png",
      "/images/mentors/anubhab-rahman-cropped.png",
    ],
    sourceWidth: 1066,
    sourceHeight: 1074,
    crop: [175, 58, 680, 930],
  },
  "mentor-mir-hasib": {
    sources: ["/images/mentors/mir-hasib.png"],
    sourceWidth: 922,
    sourceHeight: 1152,
    crop: [70, 28, 780, 1060],
  },
  "mentor-mohammad-salekeen-ibrahim": {
    sources: ["/images/mentors/mohammad-salekeen-ibrahim.png"],
    sourceWidth: 490,
    sourceHeight: 523,
    crop: [0, -100, 490, 623],
  },
  "mentor-syed-himyanuddin-ahmed": {
    sources: ["/images/mentors/syed-himyanuddin-ahmed.png"],
    sourceWidth: 1066,
    sourceHeight: 1066,
    crop: [110, 22, 850, 1150],
  },
  "mentor-md-manik-hossain": {
    sources: ["/images/mentors/md-manik-hossain.png"],
    sourceWidth: 1904,
    sourceHeight: 2560,
    crop: [190, 65, 1530, 2080],
  },
};
