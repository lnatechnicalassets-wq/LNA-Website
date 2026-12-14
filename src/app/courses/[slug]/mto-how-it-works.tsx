import Image from "next/image";
import { mtoHowItWorksCopy as copy } from "@/lib/content/course-how-it-works";
import styles from "./mto-how-it-works.module.css";

function StepIcon({ stepNumber }: { stepNumber: string }) {
  switch (stepNumber) {
    case "01":
      return (
        <svg viewBox="0 0 36 36" width="44" height="44" fill="none" aria-hidden="true">
          <rect x="4" y="8" width="28" height="20" rx="4" fill="#E4F2F5" stroke="#168D98" strokeWidth="1.8" />
          <path d="M4 14h28" stroke="#168D98" strokeWidth="2.2" />
          <rect x="8" y="19" width="8" height="4" rx="1" fill="#168D98" />
          <circle cx="25.5" cy="21" r="2.2" fill="#F3C661" />
        </svg>
      );
    case "02":
      return (
        <svg viewBox="0 0 36 36" width="44" height="44" fill="none" aria-hidden="true">
          <rect x="5" y="7" width="26" height="17" rx="3" fill="#EEF8F3" stroke="#00855B" strokeWidth="1.8" />
          <path d="M3 26.5h30" stroke="#00855B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="18" cy="14" r="2.5" fill="#00855B" />
          <path d="M13 20.5c.9-2 2.7-3 5-3s4.1 1 5 3" stroke="#00855B" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case "03":
      return (
        <svg viewBox="0 0 36 36" width="44" height="44" fill="none" aria-hidden="true">
          <rect x="4" y="9" width="20" height="18" rx="3.5" fill="#EEF6FF" stroke="#0078BC" strokeWidth="1.8" />
          <path d="m24 15 8-4.5v15L24 21v-6Z" fill="#CFE5FA" stroke="#0078BC" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="14" cy="18" r="3" fill="#0078BC" />
        </svg>
      );
    case "04":
      return (
        <svg viewBox="0 0 36 36" width="44" height="44" fill="none" aria-hidden="true">
          <rect x="7" y="6" width="22" height="25" rx="3.5" fill="#E4F2F5" stroke="#168D98" strokeWidth="1.8" />
          <rect x="13" y="4" width="10" height="4.5" rx="2" fill="#168D98" />
          <path d="m13 18.5 3.2 3.2 6.8-6.7" stroke="#168D98" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 25.5h10" stroke="#536480" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "05":
      return (
        <svg viewBox="0 0 36 36" width="44" height="44" fill="none" aria-hidden="true">
          <path d="M9 5h12l7 7v19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="#E4F2F5" stroke="#007B95" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M21 5v7h7" stroke="#007B95" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="14" cy="16" r="2.2" fill="#007B95" />
          <path d="M12 22h11M12 26h8" stroke="#007B95" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case "06":
      return (
        <svg viewBox="0 0 36 36" width="44" height="44" fill="none" aria-hidden="true">
          <circle cx="18" cy="14" r="8.5" fill="#FFF6E9" stroke="#B75B00" strokeWidth="1.8" />
          <circle cx="18" cy="14" r="4.2" fill="#F3C661" />
          <path d="M13.5 21.5 11.5 31l6.5-3.4L24.5 31l-2-9.5" fill="#F9E5C5" stroke="#B75B00" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case "07":
    default:
      return (
        <svg viewBox="0 0 36 36" width="44" height="44" fill="none" aria-hidden="true">
          <rect x="5" y="6" width="26" height="19" rx="3" fill="#E4F2F5" stroke="#168D98" strokeWidth="1.8" />
          <path d="M10 12h10M10 16.5h7" stroke="#168D98" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="24" cy="21" r="4.5" fill="#F3C661" stroke="#B75B00" strokeWidth="1.5" />
          <path d="M22 25v6l2-1.5L26 31v-6" fill="#F9E5C5" stroke="#B75B00" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
  }
}

function PlatformBrand({ brandTone, brand }: { brandTone: string; brand: string }) {
  if (brandTone === "bkash") {
    return (
      <Image
        className={styles.bkashLogo}
        src="/images/payments/bkash-bird.png"
        width={56}
        height={56}
        alt={brand}
      />
    );
  }
  if (brandTone === "classroom") {
    return (
      <svg
        className={styles.platformLogoOnly}
        viewBox="0 0 32 32"
        width="44"
        height="44"
        role="img"
        aria-label={brand}
      >
        <rect x="3" y="5" width="26" height="22" rx="3" fill="#F4B400" />
        <rect x="6" y="8" width="20" height="16" rx="1.5" fill="#0F9D58" />
        <circle cx="16" cy="14" r="2.6" fill="#FFFFFF" />
        <path d="M11.5 21.5c.8-2.2 2.4-3.3 4.5-3.3s3.7 1.1 4.5 3.3" fill="#FFFFFF" />
        <rect x="17" y="21.5" width="6" height="2" rx="1" fill="#F4B400" />
      </svg>
    );
  }
  if (brandTone === "meet") {
    return (
      <svg
        className={styles.platformLogoOnly}
        viewBox="0 0 32 32"
        width="44"
        height="44"
        role="img"
        aria-label={brand}
      >
        <path d="M5 10a3 3 0 0 1 3-3h9v7H5v-4Z" fill="#00832D" />
        <path d="M5 14h12v11H8a3 3 0 0 1-3-3v-8Z" fill="#0066DA" />
        <path d="M17 7h3v9l-3 2V7Z" fill="#FFBA00" />
        <path d="M20 12.5 27 8v16l-7-4.5v-7Z" fill="#00AC47" />
        <path d="M17 18l3-2v9h-3v-7Z" fill="#EA4335" />
      </svg>
    );
  }
  if (brandTone === "canva") {
    return (
      <svg
        className={styles.platformLogoOnly}
        viewBox="0 0 32 32"
        width="44"
        height="44"
        role="img"
        aria-label={brand}
      >
        <defs>
          <linearGradient id="lna-canva-badge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#00C4CC" />
            <stop offset="55%" stopColor="#2D8CFF" />
            <stop offset="100%" stopColor="#7D2AE8" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="13" fill="url(#lna-canva-badge)" />
        <path
          d="M20.2 19.6c-.8 1.2-2.1 2-3.7 2-2.6 0-4.4-2-4.4-5.2 0-3.5 2.1-6 5-6 1.5 0 2.7.7 3.2 1.8l-1.9 1c-.3-.6-.8-.9-1.4-.9-1.5 0-2.5 1.5-2.5 3.8 0 2.1.9 3.3 2.3 3.3.9 0 1.6-.4 2-1.2l1.4 1.4Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }
  return <span className={styles.brandPlaceholder}>{brand}</span>;
}

function AcademyStepBrand({ stepNumber, brand }: { stepNumber: string; brand: string }) {
  if (stepNumber === "07") {
    return (
      <Image
        className={styles.academyLogoOnly}
        src="/images/brand/logo.png"
        width={56}
        height={56}
        alt={brand}
      />
    );
  }
  if (stepNumber === "04") {
    return (
      <svg
        className={styles.brandBadgeIcon}
        viewBox="0 0 40 40"
        width="44"
        height="44"
        fill="none"
        aria-label="Assessment"
      >
        <circle cx="20" cy="20" r="18" fill="#EEF8F3" stroke="#00855B" strokeWidth="1.5" />
        <rect x="11" y="10" width="14" height="19" rx="2.5" fill="#FFFFFF" stroke="#00855B" strokeWidth="1.5" />
        <path d="M14.5 15.5h7M14.5 19.5h6M14.5 23.5h4" stroke="#536480" strokeWidth="1.4" strokeLinecap="round" />
        <path d="m22.5 26 6.2-6.2 2.3 2.3-6.2 6.2-3.1.8.8-3.1Z" fill="#F3C661" stroke="#B75B00" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg
      className={styles.brandBadgeIcon}
      viewBox="0 0 40 40"
      width="44"
      height="44"
      fill="none"
      aria-label="Recommendation letter"
    >
      <circle cx="20" cy="20" r="18" fill="#FFF6E9" stroke="#B75B00" strokeWidth="1.5" />
      <rect x="11" y="9.5" width="16" height="20" rx="2.5" fill="#FFFFFF" stroke="#B75B00" strokeWidth="1.5" />
      <path d="M14.5 14.5h9M14.5 18.5h8" stroke="#536480" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="24" cy="24.5" r="3.2" fill="#F3C661" stroke="#B75B00" strokeWidth="1.3" />
      <path d="M22.6 27.3 22 32l2-1.2L26 32l-.6-4.7" fill="#F9E5C5" stroke="#B75B00" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

type JourneyStep = (typeof copy.phases)[number]["steps"][number];

export function MtoHowItWorks() {
  const leftSteps: JourneyStep[] = [...copy.phases[0].steps, ...copy.phases[1].steps];
  const rightSteps: JourneyStep[] = [...copy.phases[2].steps];

  const renderStep = (step: JourneyStep) => (
    <li className={styles.step} key={step.number}>
      <span className={styles.number} aria-hidden="true">
        {step.number}
      </span>
      <span className={styles.stepIcon} aria-hidden="true">
        <StepIcon stepNumber={step.number} />
      </span>
      <div className={styles.stepText}>
        <h3>{step.title}</h3>
        <p>{step.detail}</p>
      </div>
      <div className={styles.stepBrand}>
        {step.brandTone === "academy" ? (
          <AcademyStepBrand stepNumber={step.number} brand={step.brand} />
        ) : (
          <PlatformBrand brandTone={step.brandTone} brand={step.brand} />
        )}
      </div>
    </li>
  );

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

      <div className={styles.journey}>
        <ol className={styles.steps} start={1}>
          {leftSteps.map(renderStep)}
        </ol>
        <ol className={styles.steps} start={5}>
          {rightSteps.map(renderStep)}
        </ol>
      </div>
    </section>
  );
}
