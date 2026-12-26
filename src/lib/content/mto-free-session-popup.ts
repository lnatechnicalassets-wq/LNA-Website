export interface PopupSpeaker {
  id: string;
  name: string;
  role: string;
  portraitSrc: string;
  width: number;
  height: number;
  alt: string;
  backdropTone: "teal" | "navy";
}

export interface MtoFreeSessionPopupConfig {
  id: string;
  storageKey: string;
  enabled: boolean;
  /**
   * Client-side date cutoff evaluated against the visitor's device clock using an
   * explicit Bangladesh (+06:00) timezone offset so visitor timezone never shifts the instant.
   */
  expiresAt: string;
  brand: string;
  eyebrow: string;
  titleLead: string;
  titleMain: string;
  supportingCopy: string;
  dateLabel: string;
  srDescription: string;
  desktopPrompt: string;
  mobilePrompt: string;
  primaryActionLabel: string;
  /**
   * TODO: Supply the verified campaign-specific WhatsApp group invite URL
   * (e.g., "https://chat.whatsapp.com/...") before enabling/publishing this campaign action.
   * Never substitute LNA's general WhatsApp support chat link or "#".
   */
  whatsappGroupUrl: string | null;
  whatsappPendingNote: string;
  secondaryActionLabel: string;
  secondaryHref: string;
  closeLabel: string;
  speakers: readonly [PopupSpeaker, PopupSpeaker];
}

const CAMPAIGN_ID = "mto-free-session-2026-12-30";

export function getPopupStorageKey(campaignId: string): string {
  return `lna:campaign:shown:${campaignId}`;
}

export const mtoFreeSessionPopupConfig: MtoFreeSessionPopupConfig = {
  id: CAMPAIGN_ID,
  storageKey: getPopupStorageKey(CAMPAIGN_ID),
  enabled: true,
  expiresAt: "2026-12-31T00:00:00+06:00",
  brand: "LNA",
  eyebrow: "MTO READINESS",
  titleLead: "MTO",
  titleMain: "ফ্রি লাইভ সেশন",
  supportingCopy: "দুই MTO মেন্টরের সঙ্গে বিশেষ আয়োজন।",
  dateLabel: "৩০ ডিসেম্বর ২০২৬",
  srDescription: "দুই MTO মেন্টরের সঙ্গে বিশেষ আয়োজন। ৩০ ডিসেম্বর ২০২৬।",
  desktopPrompt: "আপডেট পেতে WhatsApp গ্রুপে যোগ দিন।",
  mobilePrompt: "আপডেট পেতে গ্রুপে যোগ দিন।",
  primaryActionLabel: "Join WhatsApp Group",
  // TODO: Supply verified campaign WhatsApp group invite URL (https://chat.whatsapp.com/...) before launch.
  whatsappGroupUrl: null,
  whatsappPendingNote: "WhatsApp group invite link is not connected yet.",
  secondaryActionLabel: "MTO প্রোগ্রাম দেখুন",
  secondaryHref: "/courses/mto-readiness",
  closeLabel: "Close free session announcement",
  speakers: [
    {
      id: "anubhab",
      name: "Anubhab Rahman",
      role: "CHRO, Nagad",
      portraitSrc: "/images/mto-campaign/anubhab.webp",
      width: 880,
      height: 887,
      alt: "Anubhab Rahman",
      backdropTone: "teal",
    },
    {
      id: "hasib",
      name: "Mir Hasib Mahmud",
      role: "CEO, LNA",
      portraitSrc: "/images/mto-campaign/hasib.webp",
      width: 840,
      height: 1050,
      alt: "Mir Hasib Mahmud",
      backdropTone: "navy",
    },
  ],
};

/**
 * In-memory fallback used only when browser sessionStorage throws (e.g., restricted
 * privacy modes). Prevents repeat popups during client-side navigation within the current
 * JS runtime, though it cannot persist across a full page refresh.
 */
const inMemoryShownKeys = new Set<string>();

export function isPopupRouteEligible(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname !== "/admin" && !pathname.startsWith("/admin/");
}

/**
 * Evaluates static enabled flag and timezone-qualified expiry against the visitor device clock.
 */
export function isPopupCampaignActive(
  config: Pick<MtoFreeSessionPopupConfig, "enabled" | "expiresAt">,
  nowMs: number = Date.now()
): boolean {
  if (!config.enabled) return false;
  const expiryMs = Date.parse(config.expiresAt);
  if (Number.isNaN(expiryMs)) return false;
  return nowMs < expiryMs;
}

export function isOpeningLoaderDone(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.lnaOpening === "done";
}

export function hasPopupBeenShown(storageKey: string): boolean {
  if (inMemoryShownKeys.has(storageKey)) return true;
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(storageKey) === "1";
  } catch {
    return inMemoryShownKeys.has(storageKey);
  }
}

export function markPopupAsShown(storageKey: string): void {
  inMemoryShownKeys.add(storageKey);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(storageKey, "1");
  } catch {
    // Keep in-memory fallback marked when sessionStorage is blocked.
  }
}

export function resetPopupInMemoryFallbackForTests(): void {
  inMemoryShownKeys.clear();
}
