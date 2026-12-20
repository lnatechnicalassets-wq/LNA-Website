import { AboutHeroSection } from "@/components/about/about-hero-section";
import { AboutPurposeSection } from "@/components/about/about-purpose-section";
import { AboutApproachSection } from "@/components/about/about-approach-section";
import { AboutClosingSection } from "@/components/about/about-closing-section";
import styles from "@/components/about/about-page.module.css";

export const metadata = {
  title: "About Us | Lead Nation Academy",
  description:
    "Learn about Lead Nation Academy, our mission and vision, and how practical training and professional guidance help learners prepare for working life.",
};

export default function AboutPage() {
  return (
    <div className={styles.page}>
      <AboutHeroSection />
      <AboutPurposeSection />
      <AboutApproachSection />
      <AboutClosingSection />
    </div>
  );
}
