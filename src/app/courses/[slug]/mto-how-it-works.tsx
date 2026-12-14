import Image from "next/image";
import {
  UserRound, GraduationCap, BriefcaseBusiness, CreditCard, Laptop,
  Video, Layers, Pencil, Star, Award,
} from "lucide-react";
import { mtoHowItWorksCopy as copy } from "@/lib/content/course-how-it-works";
import styles from "./mto-how-it-works.module.css";

const phaseIcons = { join: UserRound, learn: GraduationCap, forward: BriefcaseBusiness };
const stepIcons = {
  "01": CreditCard, "02": Laptop, "03": Video, "04": Layers,
  "05": Pencil, "06": Star, "07": Award,
};

export function MtoHowItWorks() {
  return (
    <section
      id="course-how-it-works"
      className={styles.section}
      aria-labelledby="mto-how-it-works-title"
      data-testid="mto-how-it-works"
    >
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="mto-how-it-works-title">
          {copy.titleLead} <em>{copy.titleAccent}</em>
        </h2>
        <p className={styles.introduction}>{copy.introduction}</p>
      </header>

      <div className={styles.phases}>
        {copy.phases.map((phase) => {
          const PhaseIcon = phaseIcons[phase.tone];
          return (
            <div
              className={`${styles.phase} ${styles[phase.tone]}`}
              key={phase.label}
              role="group"
              aria-label={copy.phaseDescription(phase.label, phase.steps[0].number, phase.steps[phase.steps.length - 1].number)}
            >
              <div className={styles.phaseRail} aria-hidden="true">
                <span className={styles.marker} />
                <span className={styles.phasePill}><PhaseIcon size={28} strokeWidth={1.5} /><span>{phase.label}</span></span>
              </div>
              <div className={styles.phaseBody}>
                <header className={styles.phaseIntro}>
                  <PhaseIcon className={styles.phaseIcon} size={38} strokeWidth={1.5} aria-hidden="true" />
                  <div>
                    <h3>{phase.label}</h3>
                    <p>{phase.description}</p>
                  </div>
                </header>
                <ol className={styles.steps} start={Number(phase.steps[0].number)}>
                  {phase.steps.map((step) => {
                    const StepIcon = stepIcons[step.number];
                    return (
                      <li className={styles.step} key={step.number}>
                        <div className={styles.stepMain}>
                          <span className={styles.stepIcon} aria-hidden="true"><StepIcon size={30} strokeWidth={1.6} /></span>
                          <div className={styles.stepText}>
                            <span className={styles.number} aria-hidden="true">{step.number}</span>
                            <h4>{step.title}</h4>
                            <p className={styles.detail}>{step.detail}</p>
                          </div>
                        </div>
                        <div className={styles.stepBrand}>
                          {step.brandTone === "academy" ? (
                            <span className={styles.academyBrand}>
                              <Image className={styles.academyMark} src={copy.academyLogoSrc} width={36} height={36} alt="" />
                              <strong className={styles.academyShortName} aria-hidden="true">{copy.academyShortName}</strong>
                              <span className={styles.academyName}>{step.brand}</span>
                            </span>
                          ) : (
                            <span className={`${styles.brandPlaceholder} ${styles[step.brandTone]}`} data-brand-placeholder={step.brandTone}>{step.brand}</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
