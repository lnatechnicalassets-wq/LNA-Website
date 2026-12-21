import Image from "next/image";
import { ArrowDown } from "lucide-react";
import styles from "./about-page.module.css";

export function AboutHeroSection() {
  return (
    <section className={styles.heroSection} aria-labelledby="about-hero-heading">
      {/* Sweeping architectural teal/navy backdrop matching the locked Section 1 layout */}
      <svg
        className={styles.heroSweep}
        viewBox="0 0 900 720"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="aboutHeroTealDepth" cx="78%" cy="42%" r="72%">
            <stop offset="0%" stopColor="#043f4f" />
            <stop offset="52%" stopColor="#055e6e" />
            <stop offset="100%" stopColor="#007d85" />
          </radialGradient>
        </defs>
        <path
          d="M440,0 C220,165 110,435 20,720 L900,720 L900,0 Z"
          fill="url(#aboutHeroTealDepth)"
        />
      </svg>

      <div className={styles.container}>
        <div className={styles.heroGrid}>
          <div>
            <span className={styles.ruleTeal} aria-hidden="true" />
            <p className={styles.eyebrow}>ABOUT LEAD NATION ACADEMY</p>
            <h1 id="about-hero-heading" className={styles.heroTitle}>
              Practical learning. Real-world <em className={styles.emAccent}>confidence.</em>
            </h1>
            <p className={styles.heroCopy}>
              Lead Nation Academy helps students, graduates and young professionals prepare for
              working life through structured training and practical industry guidance.
            </p>
            <a href="#learning-approach" className={styles.heroCta}>
              <span>Explore our approach</span>
              <ArrowDown size={18} strokeWidth={2.2} aria-hidden="true" />
            </a>
          </div>

          <figure className={styles.heroMedia}>
            <div className={styles.heroFrame}>
              <Image
                src="/images/irgp/aiub-classroom-1.jpeg"
                alt="Lead Nation Academy facilitators and students during an Industry Readiness Graduate Program session"
                fill
                priority
                sizes="(max-width: 959px) 100vw, 52vw"
                className={styles.heroImage}
              />
            </div>
            <figcaption className={styles.heroCaption}>IRGP · Learning in practice</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
