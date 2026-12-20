import campaign from "../../../content/home/mto-campaign.json";

/** Approved homepage course imagery and interface copy. */
export const courseShowcase = {
  artwork: {
    "mto-readiness": "/images/courses/mto-mentors-banner.jpg",
    irgp: "/images/irgp/aiub-classroom-1.jpeg",
  },
  visits: campaign.visits,
  sectionTitle: "Courses & Programs",
  previous: "Previous program",
  next: "Next program",
  mentors: "Industry mentors",
  fee: "Program fee",
  batchStatus: "Batch status",
  modules: "modules",
  completed: "Completed",
  open: "Applications Open",
  upcoming: "Upcoming",
  free: "Free",
  story: "Program Story",
  explore: "Explore Program",
} as const;
