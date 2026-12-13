import Image from "next/image";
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
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-how-it-works-title">{copy.title}</h2>
        <p className={styles.introduction}>{copy.introduction}</p>
      </header>

      <div className={styles.phases}>
        {copy.phases.map((phase) => (
          <div
            className={`${styles.phase} ${styles[phase.tone]}`}
            key={phase.label}
            role="group"
            aria-label={`${phase.label}: steps ${phase.steps[0].number} to ${phase.steps[phase.steps.length - 1].number}`}
          >
            <div className={styles.phaseHeading}>
              <span className={styles.marker} aria-hidden="true" />
              <h3>{phase.label}</h3>
            </div>
            <ol className={styles.steps} start={Number(phase.steps[0].number)}>
              {phase.steps.map((step) => (
                <li className={styles.step} key={step.number}>
                  <div className={styles.stepTop}>
                    <span className={styles.number} aria-hidden="true">{step.number}</span>
                    {step.brandTone === "academy" ? (
                      <Image
                        className={styles.academyMark}
                        src="/images/brand/logo-crest.png"
                        width={38}
                        height={38}
                        alt={step.brand}
                      />
                    ) : (
                      <span className={`${styles.wordmark} ${styles[step.brandTone]}`}>
                        {step.brand}
                      </span>
                    )}
                  </div>
                  <h4>{step.title}</h4>
                  <p>{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
