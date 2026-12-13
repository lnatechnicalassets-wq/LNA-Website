import Link from "next/link";
import { mtoHowItWorksCopy as copy } from "@/lib/content/course-how-it-works";
import styles from "./mto-how-it-works.module.css";

interface MtoHowItWorksProps {
  canEnroll: boolean;
  enrollmentHref: string;
  multipleBatches: boolean;
}

export function MtoHowItWorks({
  canEnroll,
  enrollmentHref,
  multipleBatches,
}: MtoHowItWorksProps) {
  return (
    <section
      id="course-how-it-works"
      className={styles.section}
      aria-labelledby="mto-how-it-works-title"
      data-testid="mto-how-it-works"
    >
      <div className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-how-it-works-title">
          {copy.titleLines.map((line) => (
            <span key={line}>{line} </span>
          ))}
        </h2>
        <p className={styles.audience}>{copy.audience}</p>
        {canEnroll && (
          <Link
            href={enrollmentHref}
            className={styles.action}
            data-testid="mto-workflow-action"
          >
            {multipleBatches ? copy.chooseBatch : copy.confirmSeat}
          </Link>
        )}
      </div>
      <ol className={styles.steps}>
        {copy.steps.map((step, index) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.number} aria-hidden="true">
              {index + 1}
            </span>
            <div className={styles.stepBody}>
              <h3>{step.title}</h3>
              {step.detail && <p>{step.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
