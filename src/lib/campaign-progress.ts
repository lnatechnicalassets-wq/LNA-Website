import { mtoCampaignProgress as campaign } from "@/lib/content/course-campaign-progress";

export interface CampaignProgress {
  value: number;
  target: number;
  phase: "baseline" | "increasing" | "capped";
}

/** A pure calendar projection: no persistence, randomness, requests or enrollment inputs. */
export function getCampaignProgress(now: Date = new Date()): CampaignProgress | null {
  if (!Number.isFinite(now.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: campaign.timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const startMs = Date.parse(`${campaign.incrementStart}T00:00:00Z`);
  if (!Number.isFinite(todayMs) || !Number.isFinite(startMs)) return null;
  // Day 1 is December 20 (+1); day 2 is December 21 (+2).
  const increments = Math.max(0, Math.floor((todayMs - startMs) / 86_400_000) + 1);
  const increase = Math.floor(increments / 2) * 3 + (increments % 2);
  const value = Math.min(campaign.cap, campaign.baseline + increase);
  return {
    value,
    target: campaign.target,
    phase: value >= campaign.cap ? "capped" : increments === 0 ? "baseline" : "increasing",
  };
}
