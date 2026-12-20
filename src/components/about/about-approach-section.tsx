import Image from "next/image";
import styles from "./about-page.module.css";

const APPROACH_PILLARS = [
  {
    number: "01",
    title: "Practical learning",
    description:
      "Build practical skills through focused training, guided exercises and applied tasks.",
  },
  {
    number: "02",
    title: "Professional guidance",
    description:
      "Learn from industry perspectives, structured mentorship and constructive feedback.",
  },
  {
    number: "03",
    title: "Career preparation",
    description:
      "Develop workplace communication and interview readiness, with screening-based pathways to pursue internships and job opportunities.",
  },
] as const;

export function AboutApproachSection() {
  return (
    <section
      id="learning-approach"
      className={styles.approachSection}
      aria-labelledby="about-approach-heading"
    >
      <div className={styles.container}>
        <div className={styles.approachGrid}>
          <figure className={styles.approachMedia}>
            <div className={styles.approachFrameWrap}>
              <span className={styles.approachBackdrop} aria-hidden="true" />
              <div className={styles.approachFrame}>
                <Image
                  src="/images/irgp/aiub-interview-3.jpeg"
                  alt="Graduates participating in real-time practice interviews during the IRGP assessment drive"
                  fill
                  sizes="(max-width: 959px) 100vw, 46vw"
                  className={styles.approachImage}
                />
              </div>
            </div>
            <figcaption className={styles.approachCaption}>IRGP · Real-time interviews</figcaption>
          </figure>

          <div>
            <span className={styles.ruleTeal} aria-hidden="true" />
            <p className={styles.eyebrow}>THE LNA APPROACH</p>
            <h2 id="about-approach-heading" className={styles.sectionTitle}>
              Learning that moves <em className={styles.emAccent}>you forward.</em>
            </h2>

            <ol className={styles.approachList}>
              {APPROACH_PILLARS.map((pillar) => (
                <li key={pillar.number} className={styles.approachRow}>
                  <span className={styles.approachNumber}>{pillar.number}</span>
                  <div className={styles.approachBody}>
                    <h3 className={styles.approachRowTitle}>{pillar.title}</h3>
                    <p className={styles.approachRowCopy}>{pillar.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
