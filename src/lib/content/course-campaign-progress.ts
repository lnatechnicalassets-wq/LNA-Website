/** Owner-authorized campaign illustration. Never use these numbers for enrollment decisions. */
export const mtoCampaignProgress = {
  provenance: {
    class: "B",
    verified: false,
    source: "Owner-directed date-based campaign projection; not confirmed registrations, occupied seats or verified capacity.",
  },
  enabled: true,
  baseline: 10,
  target: 100,
  cap: 80,
  incrementStart: "2026-12-20",
  timeZone: "Asia/Dhaka",
  heading: "Projected campaign progress",
  loading: "Calculating projection…",
  metric: (count: number, target: number) => `${count} / ${target} projected`,
  chartLabel: (count: number, target: number) => `Projected campaign progress: ${count} out of ${target}. Not actual registrations or occupied seats.`,
  disclaimer: "Projection only — not actual registrations or occupied seats. Does not affect real availability.",
  targetNote: "100 is the campaign target, not verified batch capacity.",
  baselineNote: "Baseline through December 19, 2026; daily projection begins December 20 (Dhaka time).",
  activeNote: "Alternates +1 and +2 per Dhaka calendar day; stops at 80/100.",
  cappedNote: "Campaign projection capped at 80/100; real availability is unchanged.",
} as const;
