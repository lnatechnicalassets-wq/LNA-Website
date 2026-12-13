import { mtoCurriculumCopy as copy } from "@/lib/content/course-curriculum";
import styles from "./mto-curriculum.module.css";

export function MtoCurriculum() {
  return (
    <section id="course-curriculum" className={styles.section} aria-labelledby="mto-curriculum-title" data-testid="mto-curriculum">
      <div className={styles.cover}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <p className={styles.title}>
          {copy.coverTitle}
        </p>
        <p className={styles.coverDescription}>{copy.coverDescription}</p>
        <dl className={styles.facts}>
          <div>
            <dt>{copy.sessionsLabel}</dt>
            <dd>16</dd>
          </div>
          <div>
            <dt>{copy.weeksLabel}</dt>
            <dd>6</dd>
          </div>
        </dl>
      </div>

      <div className={styles.index}>
        <div className={styles.heading}>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h2 id="mto-curriculum-title">{copy.title}</h2>
          <p>{copy.introduction}</p>
        </div>
        <div className={styles.columnHead} aria-hidden="true">
          <span>{copy.columnWeek}</span>
          <span>{copy.columnFocus}</span>
          <span>{copy.columnOutput}</span>
        </div>
        <ol className={styles.weekList}>
          {copy.weeks.map((item) => (
            <li key={item.week} className={styles.week}>
              <div className={styles.weekNumber}>
                <span>{copy.columnWeek}</span>
                <strong>{item.week}</strong>
              </div>
              <div className={styles.focus}>
                <span className={styles.sessionRange}>
                  {copy.sessionLabel} {item.sessions}
                </span>
                <h4>{item.focus}</h4>
              </div>
              <div className={styles.output}>
                <span>{copy.outputLabel}</span>
                <p>{item.output}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
