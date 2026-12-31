"use client";

import React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import styles from "./enrollment-view.module.css";

export type AdmissionsStepId = "choose" | "details" | "payment";

export interface AdmissionsStepperProps {
  activeStep: AdmissionsStepId;
  completedSteps: ReadonlySet<AdmissionsStepId>;
  onSelectStep?: (step: AdmissionsStepId) => void;
}

const STEPS: ReadonlyArray<{ id: AdmissionsStepId; num: string; label: string }> = [
  { id: "choose", num: "01", label: "Choose option" },
  { id: "details", num: "02", label: "Your details" },
  { id: "payment", num: "03", label: "Payment" },
];

export function AdmissionsStepper({
  activeStep,
  completedSteps,
  onSelectStep,
}: AdmissionsStepperProps) {
  return (
    <div className={styles.stepperWrap}>
      <div className={`${styles.container} ${styles.stepperInner}`}>
        <nav aria-label="Enrollment progress">
          <ol className={styles.stepperList}>
            {STEPS.map((step, index) => {
              const isActive = step.id === activeStep;
              const isDone = completedSteps.has(step.id);
              const canClick =
                Boolean(onSelectStep) &&
                isDone &&
                !isActive &&
                step.id === "choose" &&
                activeStep === "details";

              return (
                <li key={step.id} className={styles.stepItem}>
                  {index > 0 && <span aria-hidden="true" className={styles.stepDivider} />}
                  {canClick ? (
                    <button
                      type="button"
                      className={styles.stepButton}
                      onClick={() => onSelectStep?.(step.id)}
                    >
                      <Check
                        size={15}
                        strokeWidth={2.5}
                        className={styles.stepDoneIcon}
                        aria-hidden="true"
                      />
                      <span className={styles.numerals}>{step.num}</span>
                      <span>{step.label}</span>
                    </button>
                  ) : (
                    <span
                      aria-current={isActive ? "step" : undefined}
                      className={`${styles.stepLabel} ${isActive ? styles.stepActive : ""}`}
                    >
                      {isDone && (
                        <Check
                          size={15}
                          strokeWidth={2.5}
                          className={styles.stepDoneIcon}
                          aria-hidden="true"
                        />
                      )}
                      <span className={styles.numerals}>{step.num}</span>
                      <span>{step.label}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className={styles.stepperUtility}>
          <Link href="/status" className={styles.stepperUtilityLink}>
            Application status
          </Link>
          <span aria-hidden="true" className={styles.stepDivider} />
          <Link href="/#contact" className={styles.stepperUtilityLink}>
            Need help?
          </Link>
        </div>
      </div>
    </div>
  );
}
