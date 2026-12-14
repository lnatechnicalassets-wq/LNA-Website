"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  UsersRound, Tag, CalendarDays, Calendar, Laptop, MapPin, Check,
  Video, Target, Layers, Award, ChevronDown, ArrowRight,
} from "lucide-react";
import { formatPoishaToBDT } from "@/lib/money";
import { getCampaignProgress, type CampaignProgress } from "@/lib/campaign-progress";
import { mtoCampaignProgress as campaign } from "@/lib/content/course-campaign-progress";
import { mtoTuitionCopy as copy } from "@/lib/content/course-faq-tuition";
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
}
const inclusionIcons = [Video, Target, Layers, Award] as const;

export function MtoTuitionBand({
  fee, originalFee, hasDiscount, hasBatchFee, isFreeBatch,
  batchName, batchNumber, multipleBatches, statusLabel, canEnroll,
  schedule, venue, dates, remainingSeats, hasCapacity, enrollmentHref,
  unavailableTitle, unavailableDescription, baseFeePoisha, payablePoisha,
  occupiedSeats, capacity,
}: MtoTuitionBandProps) {
  const inclusionId = useId();
  const [compact, setCompact] = useState(false);
  const [includesExpanded, setIncludesExpanded] = useState(false);
  const [projection, setProjection] = useState<CampaignProgress | null>(null);
  const showProjection = campaign.enabled;
  useEffect(() => {
    if (!showProjection) return;
    const refresh = () => setProjection(getCampaignProgress(new Date()));
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    const onVisibility = () => { if (document.visibilityState !== "hidden") refresh(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [showProjection]);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 760px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);

  const batchLabel = multipleBatches ? copy.availableBatches : batchName || (batchNumber ? copy.batchName(batchNumber) : copy.batchPending);
  const hasSeatCounts = !multipleBatches && hasCapacity && typeof capacity === "number" &&
    Number.isSafeInteger(capacity) && capacity > 0 && typeof occupiedSeats === "number" &&
    Number.isSafeInteger(occupiedSeats) && occupiedSeats >= 0 && occupiedSeats <= capacity;
  const occupiedPercent = hasSeatCounts ? (occupiedSeats! * 100) / capacity! : 0;
  // Display-only savings use the same integer-poisha inputs; never parse formatted prices.
  const canShowSavings = hasBatchFee && !multipleBatches && hasDiscount && originalFee &&
    typeof baseFeePoisha === "number" && Number.isSafeInteger(baseFeePoisha) &&
    typeof payablePoisha === "number" && Number.isSafeInteger(payablePoisha) &&
    payablePoisha >= 0 && baseFeePoisha > payablePoisha;
  const savedPoisha = canShowSavings ? BigInt(baseFeePoisha!) - BigInt(payablePoisha!) : 0n;
  const savedAmount = canShowSavings ? formatPoishaToBDT(savedPoisha).replace("৳", "BDT ") : undefined;
  const exactDiscountPercent = canShowSavings && (savedPoisha * 100n) % BigInt(baseFeePoisha!) === 0n
    ? ((savedPoisha * 100n) / BigInt(baseFeePoisha!)).toString() : undefined;
  const VenueIcon = venue && /\bonline\b|google meet/i.test(venue) ? Laptop : MapPin;

  return (
    <section id="course-fee" className={styles.section} aria-labelledby="mto-tuition-title" data-testid="mto-tuition" data-compact={compact}>
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{copy.heading}</p>
        <h2 id="mto-tuition-title">{copy.titleLead} <em>{copy.titleAccent}</em></h2>
        <p className={styles.introduction}>{copy.introduction}</p>
      </header>

      <div className={styles.availability}>
        <span className={styles.availabilityIcon} aria-hidden="true"><UsersRound size={29} strokeWidth={1.8} /></span>
        <div className={styles.availabilityContent}>
          <div className={styles.availabilityHeading}>
            <strong>{hasSeatCounts ? copy.occupiedSeats(occupiedSeats!) : copy.availabilityLabel}</strong>
            <span>{hasSeatCounts ? copy.capacitySummary(occupiedSeats!, capacity!, batchNumber) : `${statusLabel} · ${batchLabel}`}</span>
          </div>
          {hasSeatCounts && <>
            <div className={styles.occupancyTrack} role="progressbar" aria-label={copy.occupancyLabel} aria-valuemin={0} aria-valuemax={capacity!} aria-valuenow={occupiedSeats!}>
              <span style={{ width: `${occupiedPercent}%` }} />
            </div>
            <p className={styles.availabilityNote}>{copy.occupancyNote}</p>
          </>}
        </div>
      </div>

      {showProjection && (
        <div className={`${styles.availability} ${styles.campaignAvailability}`} data-testid="mto-campaign-projection">
          <span className={styles.availabilityIcon} aria-hidden="true"><UsersRound size={29} strokeWidth={1.8} /></span>
          <div className={styles.availabilityContent}>
            <div className={styles.availabilityHeading}>
              <strong>{campaign.heading}</strong>
              <span>{projection ? campaign.metric(projection.value, projection.target) : campaign.loading}</span>
            </div>
            {projection && <>
              <div className={styles.occupancyTrack} role="img" aria-label={campaign.chartLabel(projection.value, projection.target)}>
                <span style={{ width: `${(projection.value * 100) / projection.target}%` }} />
              </div>
              <p className={styles.campaignSchedule}>{projection.phase === "baseline" ? campaign.baselineNote : projection.phase === "capped" ? campaign.cappedNote : campaign.activeNote}</p>
            </>}
            <p className={styles.campaignDisclaimer}>{campaign.disclaimer}</p>
            <p className={styles.availabilityNote}>{campaign.targetNote}</p>
          </div>
        </div>
      )}

      <div className={styles.panels}>
        <div className={styles.feePanel}>
          <h3>{copy.feeLabel}</h3>
          <p className={styles.fee} data-testid="mto-tuition-fee">{fee}</p>
          {hasDiscount && originalFee && <p className={styles.originalFee}>{copy.previousFeeLabel}: <s>{originalFee}</s></p>}
          {savedAmount ? <p className={styles.savings}><Tag size={22} strokeWidth={1.8} aria-hidden="true" />{copy.savings(savedAmount, exactDiscountPercent)}</p> : hasDiscount && originalFee ? <p className={styles.savings}><Tag size={22} aria-hidden="true" />{copy.discountApplied}</p> : null}
          {!hasBatchFee && !multipleBatches && <p className={styles.pricingNote}>{copy.pricingPending}</p>}
          {hasBatchFee && !multipleBatches && isFreeBatch && <p className={styles.pricingNote}>{copy.freeBatch}</p>}
        </div>

        <div className={styles.termsPanel}>
          <h3>{copy.detailsLabel}</h3>
          <div className={styles.batchMeta}><strong>{batchLabel}</strong><span>{statusLabel}</span></div>
          <dl>
            <div><dt><span className={styles.detailIcon} aria-hidden="true"><Calendar size={28} strokeWidth={1.7} /></span><span className={styles.detailLabel}>{copy.sessionsLabel}</span></dt><dd>{schedule}</dd></div>
            <div><dt><span className={styles.detailIcon} aria-hidden="true"><CalendarDays size={28} strokeWidth={1.7} /></span><span className={styles.detailLabel}>{copy.datesLabel}</span></dt><dd>{multipleBatches ? copy.compareDates : dates || copy.datesPending}</dd></div>
            {venue && <div><dt><span className={styles.detailIcon} aria-hidden="true"><VenueIcon size={28} strokeWidth={1.7} /></span><span className={styles.detailLabel}>{copy.venueLabel}</span></dt><dd>{venue}</dd></div>}
            {hasCapacity && !multipleBatches && <div className={styles.seatsDetail}><dt>{copy.seatsLabel}</dt><dd>{remainingSeats}</dd></div>}
          </dl>
        </div>
      </div>

      <div className={styles.includesPanel}>
        <h3>
          <button className={styles.includesToggle} type="button" disabled={!compact} aria-expanded={!compact || includesExpanded} aria-controls={inclusionId} onClick={() => setIncludesExpanded((value) => !value)}>
            <span className={styles.includesCheck} aria-hidden="true"><Check size={26} strokeWidth={2.5} /></span>
            <span>{copy.includesLabel}</span><ChevronDown className={styles.includesChevron} size={21} aria-hidden="true" />
          </button>
        </h3>
        <ul id={inclusionId} className={styles.inclusions} data-expanded={includesExpanded}>
          {copy.inclusions.map((item, index) => {
            const Icon = inclusionIcons[index] ?? Check;
            return <li key={item}><Icon size={30} strokeWidth={1.8} aria-hidden="true" /><span>{item}</span></li>;
          })}
        </ul>
      </div>

      <div className={styles.actionArea}>
        {canEnroll ? (
          <Link className={styles.actionPanel} href={enrollmentHref} data-testid="mto-tuition-action"><span>{multipleBatches ? copy.chooseBatch : copy.confirmSeat}</span><ArrowRight size={30} aria-hidden="true" /></Link>
        ) : (
          <div className={styles.closedPanel} role="status"><strong>{unavailableTitle}</strong><span>{unavailableDescription}</span></div>
        )}
      </div>
    </section>
  );
}
