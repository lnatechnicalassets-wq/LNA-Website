"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Tag,
  CalendarDays,
  Calendar,
  Laptop,
  MapPin,
  Check,
  Video,
  Target,
  Layers,
  Award,
  ChevronDown,
  ArrowRight,
  Users,
} from "lucide-react";
import { formatPoishaToBDT } from "@/lib/money";
import { getCampaignProgress, type CampaignProgress } from "@/lib/campaign-progress";
import { mtoCampaignProgress as campaign } from "@/lib/content/course-campaign-progress";
import { mtoTuitionCopy as copy } from "@/lib/content/course-faq-tuition";
import type { CourseTuitionConfig } from "@/lib/courses/course-definition";
import styles from "./mto-tuition-band.module.css";

interface MtoTuitionBandProps {
  fee: string;
  originalFee?: string;
  hasDiscount: boolean;
  hasBatchFee: boolean;
  isFreeBatch: boolean;
  batchName?: string;
  batchNumber?: number;
  multipleBatches: boolean;
  statusLabel: string;
  canEnroll: boolean;
  schedule: string;
  venue?: string;
  dates?: string;
  remainingSeats: number;
  hasCapacity: boolean;
  enrollmentHref: string;
  unavailableTitle: string;
  unavailableDescription: string;
  baseFeePoisha?: number;
  payablePoisha?: number;
  occupiedSeats?: number;
  capacity?: number | null;
  config?: CourseTuitionConfig;
}
const inclusionIcons = [Video, Target, Layers, Award] as const;

export function MtoTuitionBand({
  fee,
  originalFee,
  hasDiscount,
  hasBatchFee,
  isFreeBatch,
  batchName,
  batchNumber,
  multipleBatches,
  statusLabel,
  canEnroll,
  schedule,
  venue,
  dates,
  remainingSeats,
  hasCapacity,
  enrollmentHref,
  unavailableTitle,
  unavailableDescription,
  baseFeePoisha,
  payablePoisha,
  config,
}: MtoTuitionBandProps) {
  const inclusionId = useId();
  const feeCardRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [includesExpanded, setIncludesExpanded] = useState(false);
  const [projection, setProjection] = useState<CampaignProgress | null>(null);
  const showProjection = config ? config.showCampaignProjection : campaign.enabled;
  useEffect(() => {
    if (!showProjection) return;
    const refresh = () => setProjection(getCampaignProgress(new Date()));
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    const onVisibility = () => {
      if (document.visibilityState !== "hidden") refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [showProjection]);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 760px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setCompact(media.matches);
    const syncMotion = () => setReducedMotion(motion.matches);
    sync();
    syncMotion();
    media.addEventListener?.("change", sync);
    motion.addEventListener?.("change", syncMotion);
    return () => {
      media.removeEventListener?.("change", sync);
      motion.removeEventListener?.("change", syncMotion);
    };
  }, []);

  const handleFeePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== "mouse") return;
    const el = feeCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const tiltY = ((x - 0.5) * 10).toFixed(2);
    const tiltX = ((0.5 - y) * 10).toFixed(2);
    el.style.setProperty("--tilt-x", `${tiltX}deg`);
    el.style.setProperty("--tilt-y", `${tiltY}deg`);
  };

  const handleFeePointerLeave = () => {
    const el = feeCardRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
  };

  const batchLabel = multipleBatches
    ? copy.availableBatches
    : batchName || (batchNumber ? copy.batchName(batchNumber) : copy.batchPending);
  // Display-only savings use the same integer-poisha inputs; never parse formatted prices.
  const canShowSavings =
    hasBatchFee &&
    !multipleBatches &&
    hasDiscount &&
    originalFee &&
    typeof baseFeePoisha === "number" &&
    Number.isSafeInteger(baseFeePoisha) &&
    typeof payablePoisha === "number" &&
    Number.isSafeInteger(payablePoisha) &&
    payablePoisha >= 0 &&
    baseFeePoisha > payablePoisha;
  const savedPoisha = canShowSavings ? BigInt(baseFeePoisha!) - BigInt(payablePoisha!) : 0n;
  const savedAmount = canShowSavings
    ? formatPoishaToBDT(savedPoisha).replace("৳", "BDT ")
    : undefined;
  const exactDiscountPercent =
    canShowSavings && (savedPoisha * 100n) % BigInt(baseFeePoisha!) === 0n
      ? ((savedPoisha * 100n) / BigInt(baseFeePoisha!)).toString()
      : undefined;
  const VenueIcon = venue && /\bonline\b|google meet/i.test(venue) ? Laptop : MapPin;

  return (
    <section
      id="course-fee"
      className={styles.section}
      aria-labelledby="mto-tuition-title"
      data-testid="mto-tuition"
      data-compact={compact}
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{config?.eyebrow ?? copy.heading}</p>
        <h2 id="mto-tuition-title">
          {config?.titleLead ?? copy.titleLead} <em>{config?.titleAccent ?? copy.titleAccent}</em>
        </h2>
        <p className={styles.introduction}>{config?.introduction ?? copy.introduction}</p>
      </header>

      <div className={styles.panels}>
        <div
          ref={feeCardRef}
          className={styles.feePanel}
          onPointerMove={handleFeePointerMove}
          onPointerLeave={handleFeePointerLeave}
        >
          <div className={styles.feeTopRow}>
            <h3>{config?.completedSummaryNote ? statusLabel : copy.feeLabel}</h3>
            {!isFreeBatch && (
              <span className={styles.paymentChip}>
                <Image src="/images/payments/bkash-bird.png" width={20} height={20} alt="bKash" />
                <span>bKash</span>
              </span>
            )}
          </div>
          <p className={styles.fee} data-testid="mto-tuition-fee">
            {fee}
          </p>
          {hasDiscount && originalFee && (
            <p className={styles.originalFee}>
              {copy.previousFeeLabel}: <s>{originalFee}</s>
            </p>
          )}
          {savedAmount ? (
            <p className={styles.savings}>
              <Tag size={20} strokeWidth={2} aria-hidden="true" />
              {copy.savings(savedAmount, exactDiscountPercent)}
            </p>
          ) : hasDiscount && originalFee ? (
            <p className={styles.savings}>
              <Tag size={20} aria-hidden="true" />
              {copy.discountApplied}
            </p>
          ) : null}
          {config?.completedSummaryNote ? (
            <p className={styles.pricingNote}>{config.completedSummaryNote}</p>
          ) : (
            <>
              {!hasBatchFee && !multipleBatches && (
                <p className={styles.pricingNote}>{copy.pricingPending}</p>
              )}
              {hasBatchFee && !multipleBatches && isFreeBatch && (
                <p className={styles.pricingNote}>{copy.freeBatch}</p>
              )}
            </>
          )}
        </div>

        <div className={styles.termsPanel}>
          <h3>{copy.detailsLabel}</h3>
          <div className={styles.batchMeta}>
            <strong>{batchLabel}</strong>
            <span>{statusLabel}</span>
          </div>
          <dl>
            <div>
              <dt>
                <span className={styles.detailIcon} aria-hidden="true">
                  <Calendar size={24} strokeWidth={1.9} />
                </span>
                <span className={styles.detailLabel}>{copy.sessionsLabel}</span>
              </dt>
              <dd>{schedule}</dd>
            </div>
            <div>
              <dt>
                <span className={styles.detailIcon} aria-hidden="true">
                  <CalendarDays size={24} strokeWidth={1.9} />
                </span>
                <span className={styles.detailLabel}>{copy.datesLabel}</span>
              </dt>
              <dd>{multipleBatches ? copy.compareDates : dates || copy.datesPending}</dd>
            </div>
            {venue && (
              <div>
                <dt>
                  <span className={styles.detailIcon} aria-hidden="true">
                    <VenueIcon size={24} strokeWidth={1.9} />
                  </span>
                  <span className={styles.detailLabel}>{copy.venueLabel}</span>
                </dt>
                <dd>{venue}</dd>
              </div>
            )}
            {hasCapacity && !multipleBatches && (
              <div className={styles.seatsDetail}>
                <dt>{copy.seatsLabel}</dt>
                <dd>{remainingSeats}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {(showProjection || (canEnroll && hasCapacity && !multipleBatches)) &&
        (() => {
          const seatsLeft =
            showProjection && projection
              ? Math.max(0, projection.target - projection.value)
              : remainingSeats;
          const taken = showProjection && projection ? projection.value : 0;
          const total =
            showProjection && projection ? projection.target : Math.max(1, remainingSeats);
          const pct = Math.min(100, Math.max(0, (taken * 100) / total));
          return (
            <div
              className={styles.seatsBar}
              data-testid="mto-campaign-projection"
              role="group"
              aria-label={`${seatsLeft} seats left`}
              aria-describedby={`${inclusionId}-campaign-note`}
              aria-busy={showProjection && !projection}
            >
              <strong className={styles.seatsLeftLabel}>
                <span className={styles.seatsBadge} aria-hidden="true">
                  <Users size={15} strokeWidth={2.2} />
                </span>
                {seatsLeft} seats left
              </strong>
              <div className={styles.seatsTrack} aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </div>
              <span className={styles.seatsTakenMeta}>
                {taken} of {total} taken
                {!multipleBatches && batchNumber ? ` · batch ${batchNumber}` : ""}
              </span>
              <span id={`${inclusionId}-campaign-note`} className={styles.campaignAccessibleNote}>
                {campaign.disclaimer} {campaign.targetNote}
              </span>
            </div>
          );
        })()}

      <div className={styles.includesPanel}>
        <h3>
          <button
            className={styles.includesToggle}
            type="button"
            disabled={!compact}
            aria-expanded={!compact || includesExpanded}
            aria-controls={inclusionId}
            onClick={() => setIncludesExpanded((value) => !value)}
          >
            <span className={styles.includesCheck} aria-hidden="true">
              <Check size={24} strokeWidth={2.5} />
            </span>
            <span>{copy.includesLabel}</span>
            <ChevronDown className={styles.includesChevron} size={21} aria-hidden="true" />
          </button>
        </h3>
        <ul id={inclusionId} className={styles.inclusions} data-expanded={includesExpanded}>
          {copy.inclusions.map((item, index) => {
            const Icon = inclusionIcons[index] ?? Check;
            return (
              <li key={item}>
                <span className={styles.inclusionBadge} data-tone={index} aria-hidden="true">
                  {index === 3 ? (
                    <Image
                      src="/images/brand/logo-crest-white.png"
                      width={406}
                      height={277}
                      sizes="26px"
                      style={{ width: "24px", height: "auto" }}
                      alt=""
                    />
                  ) : (
                    <Icon size={22} strokeWidth={2} />
                  )}
                </span>
                <span>{item}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className={styles.actionArea}>
        {canEnroll ? (
          <Link
            className={styles.actionPanel}
            href={enrollmentHref}
            data-testid="mto-tuition-action"
          >
            <span>{multipleBatches ? copy.chooseBatch : copy.confirmSeat}</span>
            <ArrowRight size={30} aria-hidden="true" />
          </Link>
        ) : config?.completedActionLabel ? (
          <Link className={styles.actionPanel} href="/#courses">
            <span>{config.completedActionLabel}</span>
            <ArrowRight size={30} aria-hidden="true" />
          </Link>
        ) : (
          <div className={styles.closedPanel} role="status">
            <strong>{unavailableTitle}</strong>
            <span>{unavailableDescription}</span>
          </div>
        )}
      </div>
    </section>
  );
}
