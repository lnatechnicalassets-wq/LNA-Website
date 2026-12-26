"use client";

import React, { useId } from "react";
import Image from "next/image";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, Calendar, X } from "lucide-react";
import type { MtoFreeSessionPopupConfig } from "@/lib/content/mto-free-session-popup";
import styles from "./mto-free-session-popup.module.css";

interface MtoFreeSessionPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onActionTaken: () => void;
  config: MtoFreeSessionPopupConfig;
}

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 2.5a9.5 9.5 0 0 0-8.26 14.19L2.5 21.5l4.97-1.22A9.5 9.5 0 1 0 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M9.45 8.5c-.22 0-.56.08-.85.4-.3.32-1.12 1.09-1.12 2.66 0 1.56 1.15 3.07 1.31 3.28.16.21 2.22 3.53 5.47 4.8 2.71 1.06 3.26.85 3.85.8.59-.05 1.9-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37-.32-.16-1.9-.94-2.19-1.05-.3-.11-.51-.16-.72.16-.22.32-.83 1.05-1.02 1.26-.19.22-.37.24-.69.08-.32-.16-1.35-.5-2.58-1.59-.95-.85-1.6-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.22.05-.4-.03-.56-.08-.16-.7-1.73-.99-2.36-.25-.54-.51-.5-.72-.51Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function MtoFreeSessionPopup({
  open,
  onOpenChange,
  onActionTaken,
  config,
}: MtoFreeSessionPopupProps) {
  const pendingNoteId = useId();
  const hasWhatsAppUrl = Boolean(
    config.whatsappGroupUrl && config.whatsappGroupUrl.startsWith("https://")
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={styles.overlay} />
        <DialogPrimitive.Content className={styles.dialog}>
          <DialogPrimitive.Description className="sr-only">
            {config.srDescription}
          </DialogPrimitive.Description>

          {/* Sticky header row ensures red close button stays accessible while scrolling */}
          <div className={styles.headerBar}>
            <Image
              src={config.brandLogoSrc}
              alt={config.brandLogoAlt}
              width={406}
              height={425}
              sizes="120px"
              className={styles.brandLogo}
            />
            <DialogPrimitive.Close aria-label={config.closeLabel} className={styles.closeButton}>
              <X className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Main announcement + mentor portraits */}
          <div className={styles.bodyGrid}>
            <div className={styles.announcement}>
              <div className={styles.eyebrowRow}>
                <span className={styles.eyebrowText}>{config.eyebrow}</span>
                <span className={styles.eyebrowRule} aria-hidden="true" />
              </div>

              <DialogPrimitive.Title className={styles.heading}>
                <span className={styles.titleLead}>{config.titleLead}</span>
                <span className={styles.titleMain}>{config.titleMain}</span>
              </DialogPrimitive.Title>

              <p className={styles.supportingCopy}>{config.supportingCopy}</p>

              <div className={styles.dateBlock}>
                <span className={styles.dateIconWrap} aria-hidden="true">
                  <Calendar size={18} />
                </span>
                <span className={styles.dateText}>{config.dateLabel}</span>
              </div>
            </div>

            <div className={styles.speakersArea}>
              <svg
                viewBox="0 0 360 170"
                fill="none"
                aria-hidden="true"
                className={styles.wireframeLines}
              >
                <path d="M12 128 L128 74 L128 164" stroke="#82ABB6" strokeWidth="1.2" />
                <path d="M168 38 L292 6 L292 150" stroke="#82ABB6" strokeWidth="1.2" />
                <path d="M150 62 L274 26 L274 156" stroke="#A8C6CE" strokeWidth="1" />
              </svg>

              <div className={styles.speakersGrid}>
                {config.speakers.map((speaker) => (
                  <div key={speaker.id} className={styles.speakerCard}>
                    <div className={styles.portraitStage}>
                      <span
                        aria-hidden="true"
                        className={`${styles.portraitPlate} ${
                          speaker.backdropTone === "teal"
                            ? styles.portraitPlateTeal
                            : styles.portraitPlateNavy
                        }`}
                      />
                      <Image
                        src={speaker.portraitSrc}
                        alt={speaker.alt}
                        width={speaker.width}
                        height={speaker.height}
                        sizes="(max-width: 819px) 160px, 210px"
                        className={styles.portraitImage}
                      />
                    </div>
                    <div className={styles.speakerCaption}>
                      <p className={styles.speakerName}>{speaker.name}</p>
                      <p className={styles.speakerRole}>{speaker.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className={styles.footerBar}>
            <p className={styles.promptDesktop}>
              {config.desktopPrompt.includes("WhatsApp") ? (
                <>
                  {config.desktopPrompt.split("WhatsApp")[0]}
                  <span className={styles.promptWhatsAppAccent}>WhatsApp</span>
                  {config.desktopPrompt.split("WhatsApp")[1]}
                </>
              ) : (
                config.desktopPrompt
              )}
            </p>
            <p className={styles.promptMobile}>{config.mobilePrompt}</p>
            <span className={styles.footerDivider} aria-hidden="true" />

            <div className={styles.actionsColumn}>
              {hasWhatsAppUrl && config.whatsappGroupUrl ? (
                <a
                  href={config.whatsappGroupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onActionTaken}
                  className={styles.primaryAction}
                >
                  <WhatsAppIcon />
                  <span>{config.primaryActionLabel}</span>
                  <ArrowRight className={styles.actionArrow} size={18} aria-hidden="true" />
                </a>
              ) : (
                <>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    aria-describedby={pendingNoteId}
                    className={styles.primaryAction}
                  >
                    <WhatsAppIcon />
                    <span>{config.primaryActionLabel}</span>
                    <ArrowRight className={styles.actionArrow} size={18} aria-hidden="true" />
                  </button>
                  <p id={pendingNoteId} className={styles.pendingNote}>
                    {config.whatsappPendingNote}
                  </p>
                </>
              )}

              <Link
                href={config.secondaryHref}
                prefetch={false}
                onClick={onActionTaken}
                className={styles.secondaryLink}
              >
                <span>{config.secondaryActionLabel}</span>
                <ArrowRight className={styles.actionArrow} size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
