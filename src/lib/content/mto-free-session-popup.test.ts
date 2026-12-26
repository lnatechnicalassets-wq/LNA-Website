import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getPopupStorageKey,
  hasPopupBeenShown,
  isOpeningLoaderDone,
  isPopupCampaignActive,
  isPopupRouteEligible,
  markPopupAsShown,
  mtoFreeSessionPopupConfig,
  resetPopupInMemoryFallbackForTests,
} from "./mto-free-session-popup";

describe("mto-free-session-popup config and helpers", () => {
  afterEach(() => {
    resetPopupInMemoryFallbackForTests();
    window.sessionStorage.clear();
    delete document.documentElement.dataset.lnaOpening;
    vi.restoreAllMocks();
  });

  it("derives storage key from campaign id and connects verified WhatsApp group invite and logo", () => {
    expect(mtoFreeSessionPopupConfig.id).toBe("mto-free-session-2026-12-30");
    expect(mtoFreeSessionPopupConfig.storageKey).toBe(
      getPopupStorageKey("mto-free-session-2026-12-30")
    );
    expect(mtoFreeSessionPopupConfig.brandLogoSrc).toBe("/images/brand/logo.png");
    expect(mtoFreeSessionPopupConfig.whatsappGroupUrl).toBe(
      "https://chat.whatsapp.com/KnDvgHO8u2CLWgYrnj7axC?s=sh&p=a&iam=2"
    );
    expect(mtoFreeSessionPopupConfig.secondaryHref).toBe("/courses/mto-readiness");
    expect(mtoFreeSessionPopupConfig.speakers).toHaveLength(2);
  });

  it("enforces Asia/Dhaka cutoff 2026-12-31T00:00:00+06:00 regardless of device timezone", () => {
    // 2026-12-30T23:59:59+06:00 === 2026-12-30T17:59:59.999Z
    const justBeforeCutoff = Date.parse("2026-12-30T17:59:59.999Z");
    expect(isPopupCampaignActive(mtoFreeSessionPopupConfig, justBeforeCutoff)).toBe(true);

    // 2026-12-31T00:00:00+06:00 === 2026-12-30T18:00:00.000Z
    const exactCutoff = Date.parse("2026-12-30T18:00:00.000Z");
    expect(isPopupCampaignActive(mtoFreeSessionPopupConfig, exactCutoff)).toBe(false);

    expect(
      isPopupCampaignActive(
        { enabled: false, expiresAt: mtoFreeSessionPopupConfig.expiresAt },
        justBeforeCutoff
      )
    ).toBe(false);
  });

  it("restricts popup eligibility to non-admin website routes", () => {
    expect(isPopupRouteEligible("/")).toBe(true);
    expect(isPopupRouteEligible("/courses/mto-readiness")).toBe(true);
    expect(isPopupRouteEligible("/enroll")).toBe(true);
    expect(isPopupRouteEligible("/status")).toBe(true);
    expect(isPopupRouteEligible("/about")).toBe(true);
    expect(isPopupRouteEligible("/admin")).toBe(false);
    expect(isPopupRouteEligible("/admin/login")).toBe(false);
    expect(isPopupRouteEligible(null)).toBe(false);
  });

  it("persists shown flag in sessionStorage and falls back in memory if sessionStorage throws", () => {
    const key = mtoFreeSessionPopupConfig.storageKey;
    expect(hasPopupBeenShown(key)).toBe(false);

    markPopupAsShown(key);
    expect(window.sessionStorage.getItem(key)).toBe("1");
    expect(hasPopupBeenShown(key)).toBe(true);

    resetPopupInMemoryFallbackForTests();
    window.sessionStorage.clear();
    const getSpy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    const setSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(hasPopupBeenShown(key)).toBe(false);
    markPopupAsShown(key);
    expect(hasPopupBeenShown(key)).toBe(true);
    expect(getSpy).toHaveBeenCalled();
    expect(setSpy).toHaveBeenCalled();
  });

  it("checks current opening loader state cleanly", () => {
    expect(isOpeningLoaderDone()).toBe(false);
    document.documentElement.dataset.lnaOpening = "done";
    expect(isOpeningLoaderDone()).toBe(true);
  });
});
