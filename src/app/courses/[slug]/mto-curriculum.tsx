import { mtoCurriculumCopy as copy } from "@/lib/content/course-curriculum";
import styles from "./mto-curriculum.module.css";

export function MtoCurriculum() {
  return (
    <section
      id="course-curriculum"
      className={styles.section}
      aria-labelledby="mto-curriculum-title"
      data-testid="mto-curriculum"
    >
      <header className={styles.heading}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-curriculum-title">{copy.title}</h2>
        <p className={styles.facts}>{copy.facts}</p>
      </header>

      <div className={styles.journey}>
        {copy.parts.map((part, partIndex) => (
          <div className={styles.part} key={part.label}>
            <div className={styles.partCard}>
              <p>{part.label}</p>
              <strong>{part.range}</strong>
            </div>
            <ol className={styles.weekList} start={part.start} aria-label={part.label}>
              {part.weeks.map((item) =>
                item.kind === "visit" ? (
                  <li
                    className={`${styles.week} ${styles.visit} ${partIndex === 1 ? styles.secondVisit : ""}`}
                    key={item.week}
                  >
                    <span className={styles.node} aria-hidden="true" />
                    <div className={styles.visitBand}>
                      <span className={styles.visitCode}>
                        {copy.weekPrefix}{String(item.week).padStart(2, "0")}
                      </span>
                      <strong>{item.label}</strong>
                    </div>
                  </li>
                ) : (
                  <li className={`${styles.week} ${styles.classWeek}`} key={item.week}>
                    <span className={styles.node} aria-hidden="true" />
                    <span className={styles.weekCode} aria-label={`${copy.weekLabel} ${item.week}`}>
                      {copy.weekPrefix}{String(item.week).padStart(2, "0")}
                    </span>
                    <span className={styles.sessions}>
                      {copy.sessionLabel} {item.sessions}
                    </span>
                    <h3>{item.focus}</h3>
                    <p className={styles.output}>{item.output}</p>
                  </li>
                )
              )}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
