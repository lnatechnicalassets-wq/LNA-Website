import { mtoHowItWorksCopy as copy } from "@/lib/content/course-how-it-works";
import styles from "./mto-how-it-works.module.css";

export function MtoHowItWorks() {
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
            <span key={line}>{line}</span>
          ))}
        </h2>
        <p className={styles.audience}>{copy.audience}</p>
      </div>

      <div className={styles.stepsWrap}>
        <ol className={styles.steps}>
          {copy.steps.map((step, index) => (
            <li key={step.title} className={styles.step}>
              <span className={styles.number} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className={styles.stepBody}>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
