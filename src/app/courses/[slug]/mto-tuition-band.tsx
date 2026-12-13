import Link from "next/link";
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
}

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
}: MtoTuitionBandProps) {
  const batchLabel = multipleBatches
    ? copy.availableBatches
    : batchName || (batchNumber ? `MTO Readiness Batch ${batchNumber}` : copy.batchPending);

  return (
    <section id="course-fee" className={styles.section} aria-labelledby="mto-tuition-title" data-testid="mto-tuition">
      <div className={styles.feePanel}>
        <div className={styles.building} aria-hidden="true" />
        <h2 id="mto-tuition-title">{copy.heading}</h2>
        <p className={styles.fee} data-testid="mto-tuition-fee">{fee}</p>
        {hasDiscount && originalFee && (
          <p className={styles.originalFee}>
            {copy.previousFeeLabel}: <s>{originalFee}</s>
          </p>
        )}
        {!hasBatchFee && <span className={styles.srOnly}>Batch pricing is pending.</span>}
        {isFreeBatch && <span className={styles.srOnly}>This batch has no tuition charge.</span>}
      </div>

      <div className={styles.termsPanel}>
        <p className={styles.status}>{statusLabel}</p>
        <h3>{batchLabel}</h3>
        <dl>
          <div><dt className={styles.srOnly}>Schedule</dt><dd>{schedule}</dd></div>
          <div><dt className={styles.srOnly}>Dates</dt><dd>{multipleBatches ? copy.compareDates : dates || copy.datesPending}</dd></div>
          {venue && <div><dt>{copy.venueLabel}</dt><dd>{venue}</dd></div>}
          {hasCapacity && !multipleBatches && (
            <div><dt>{copy.seatsLabel}</dt><dd>{remainingSeats}</dd></div>
          )}
        </dl>
      </div>

      {canEnroll ? (
        <Link className={styles.actionPanel} href={enrollmentHref}>
          <span>{multipleBatches ? copy.chooseBatch : copy.confirmSeat}</span>
          <span className={styles.arrow} aria-hidden="true">→</span>
        </Link>
      ) : (
        <div className={styles.closedPanel} role="status">
          <strong>{unavailableTitle}</strong>
          <span>{unavailableDescription}</span>
        </div>
      )}
    </section>
  );
}
