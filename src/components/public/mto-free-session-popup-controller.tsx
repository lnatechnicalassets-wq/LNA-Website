"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  hasPopupBeenShown,
  isOpeningLoaderDone,
  isPopupCampaignActive,
  isPopupRouteEligible,
  markPopupAsShown,
  mtoFreeSessionPopupConfig,
  type MtoFreeSessionPopupConfig,
} from "@/lib/content/mto-free-session-popup";
import { MtoFreeSessionPopup } from "./mto-free-session-popup";

export interface MtoFreeSessionPopupControllerProps {
  config?: MtoFreeSessionPopupConfig;
}

export function MtoFreeSessionPopupController({
  config = mtoFreeSessionPopupConfig,
}: MtoFreeSessionPopupControllerProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hasActivated, setHasActivated] = useState(false);

  useEffect(() => {
    if (open) return;
    if (!isPopupRouteEligible(pathname)) return;
    if (!isPopupCampaignActive(config)) return;
    if (hasPopupBeenShown(config.storageKey)) return;

    let cancelled = false;
    const attemptOpen = () => {
      if (cancelled) return;
      if (!isPopupRouteEligible(pathname)) return;
      if (!isPopupCampaignActive(config)) return;
      if (hasPopupBeenShown(config.storageKey)) return;
      setHasActivated(true);
      setOpen(true);
    };

    if (isOpeningLoaderDone()) {
      attemptOpen();
      return () => {
        cancelled = true;
      };
    }

    const onOpeningDone = () => {
      attemptOpen();
    };

    window.addEventListener("lna:opening-done", onOpeningDone);
    return () => {
      cancelled = true;
      window.removeEventListener("lna:opening-done", onOpeningDone);
    };
  }, [pathname, config, open]);

  // Persist shown state in sessionStorage only after the popup has actually opened.
  useEffect(() => {
    if (!open) return;
    markPopupAsShown(config.storageKey);
  }, [open, config.storageKey]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        markPopupAsShown(config.storageKey);
        setOpen(false);
      }
    },
    [config.storageKey]
  );

  const handleActionTaken = useCallback(() => {
    markPopupAsShown(config.storageKey);
    setOpen(false);
  }, [config.storageKey]);

  if (!hasActivated) {
    return null;
  }

  return (
    <MtoFreeSessionPopup
      open={open}
      onOpenChange={handleOpenChange}
      onActionTaken={handleActionTaken}
      config={config}
    />
  );
}
