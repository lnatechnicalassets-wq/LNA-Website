import styles from "./about-page.module.css";

export function AboutPurposeSection() {
  return (
    <section
      id="who-we-are"
      className={styles.purposeSection}
      aria-labelledby="about-purpose-heading"
    >
      <div className={styles.container}>
        <div className={styles.purposeGrid}>
          <div>
            <span className={styles.ruleTeal} aria-hidden="true" />
            <p className={styles.eyebrow}>WHO WE ARE</p>
            <h2 id="about-purpose-heading" className={styles.sectionTitle}>
              A clear purpose. A meaningful <em className={styles.emAccent}>direction.</em>
            </h2>
            <p className={styles.sectionCopy}>
              We support students, recent graduates and young professionals through practical
              training, career guidance and exposure to working life.
            </p>
          </div>

          <article className={styles.missionCard} aria-labelledby="about-mission-heading">
            <span className={styles.missionRule} aria-hidden="true" />
            <p className={styles.cardKickerLight}>01 / OUR PURPOSE</p>
            <h3 id="about-mission-heading" className={styles.cardTitleLight}>
              Our mission
            </h3>
            <p className={styles.cardBodyLight}>
              Help learners move from education to employment through practical training, career
              guidance and exposure to how people work in industry.
            </p>
            <svg className={styles.missionArc} viewBox="0 0 220 140" fill="none" aria-hidden="true">
              <path d="M12 136 C50 62 128 24 214 20" stroke="currentColor" strokeWidth="1.2" />
              <path d="M36 136 C74 74 144 42 214 38" stroke="currentColor" strokeWidth="1.1" />
              <path d="M68 136 C100 88 156 62 214 60" stroke="currentColor" strokeWidth="1" />
            </svg>
          </article>

          <article className={styles.visionCard} aria-labelledby="about-vision-heading">
            <div>
              <p className={styles.cardKickerTeal}>02 / OUR DIRECTION</p>
              <h3 id="about-vision-heading" className={styles.cardTitleDark}>
                Our vision
              </h3>
              <p className={styles.cardBodyDark}>
                More young people ready to contribute with confidence, take responsibility and grow
                into leadership roles.
              </p>
            </div>
            <span className={styles.visionRule} aria-hidden="true" />
          </article>
        </div>
      </div>
    </section>
  );
}
