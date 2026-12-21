import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import styles from "./about-page.module.css";

export function AboutClosingSection() {
  return (
    <section className={styles.closingSection} aria-labelledby="about-closing-heading">
      <div className={styles.container}>
        <div className={styles.closingCard}>
          <div className={styles.closingGrid}>
            <div>
              <span className={styles.ruleGold} aria-hidden="true" />
              <p className={styles.eyebrowLight}>YOUR NEXT STEP</p>
              <h2 id="about-closing-heading" className={styles.closingTitle}>
                Take your next step with <em className={styles.emAccentLight}>confidence.</em>
              </h2>
              <p className={styles.closingCopy}>Find a programme that fits your next step.</p>
            </div>

            <div className={styles.closingActions}>
              <Link href="/#courses" prefetch={false} className={styles.closingPrimary}>
                <span>Explore courses</span>
                <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </Link>
              <Link href="/#contact" prefetch={false} className={styles.closingSecondary}>
                <span>Contact LNA</span>
                <ArrowUpRight size={18} strokeWidth={2.1} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
