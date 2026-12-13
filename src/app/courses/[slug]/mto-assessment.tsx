import { mtoAssessmentCopy as copy } from "@/lib/content/course-assessment";
import styles from "./mto-assessment.module.css";

export function MtoAssessment() {
  return (
    <section
      id="course-assessment"
      className={styles.section}
      aria-labelledby="mto-assessment-title"
      data-testid="mto-assessment"
    >
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-assessment-title">{copy.title}</h2>
        <p className={styles.introduction}>{copy.introduction}</p>
      </header>

      <div className={styles.contentGrid}>
        <div className={styles.assessmentPanel}>
          <h3>{copy.assessmentLabel}</h3>
          <ol className={styles.assessmentList}>
            {copy.assessments.map((item) => (
              <li className={styles.assessmentItem} key={item.number}>
                <div className={styles.itemHeading}>
                  <span className={styles.itemNumber} aria-hidden="true">
                    {item.number}
                  </span>
                  <h4>{item.title}</h4>
                </div>
                <p>{item.description}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className={styles.certificateStack}>
          <aside className={styles.certificate} aria-labelledby="mto-certificate-title">
            <h3 id="mto-certificate-title">{copy.certificateTitle}</h3>
            <div className={styles.certificateRule} aria-hidden="true" />
            <p className={styles.criteriaLabel}>{copy.criteriaLabel}</p>
            <ul className={styles.criteriaList}>
              {copy.criteria.map((criterion) => (
                <li key={criterion}>{criterion}</li>
              ))}
            </ul>
          </aside>
        </div>
      </div>

      <div className={styles.outcomes} aria-label={copy.outcomesLabel}>
        {copy.outcomes.map((outcome) => (
          <div className={styles.outcome} key={outcome.title}>
            <h3>{outcome.title}</h3>
            <p>{outcome.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
