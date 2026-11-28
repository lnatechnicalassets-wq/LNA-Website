import "server-only";
import campaign from "../../../content/home/mto-campaign.json";

/** Public campaign copy and approved portraits, versioned with the homepage. */
export const mtoCampaign = { ...campaign, backdrop: "/images/mto-campaign/backdrop.webp" };

export type MtoCampaign = typeof mtoCampaign;

export const mtoRotationLabels = { start: "Start rotation", stop: "Stop rotation" };

export const mtoPortraitFraming: Record<
  string,
  { width: number; height: number; offset: number; center: number }
> = {
  salekeen: { width: 530, height: 566, offset: 8, center: 45.1 },
  syed: { width: 627, height: 627, offset: 54, center: 53.5 },
  anubhab: { width: 690, height: 695, offset: 90, center: 54.7 },
  manik: { width: 490, height: 659, offset: 87, center: 55.8 },
  hasib: { width: 585, height: 731, offset: 151, center: 51.1 },
};
