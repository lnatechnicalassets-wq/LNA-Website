import type { ContactConfig } from "@/lib/content";
import { contactMessage as t } from "@/lib/content/contact";
import styles from "./contact-section.module.css";

interface ContactInfoProps {
  config: ContactConfig;
}

function buildGoogleMapsHref(config: ContactConfig): string {
  if (config.mapUrl) return config.mapUrl;
  const query = [
    config.officeAddress.line1,
    config.officeAddress.line2,
    config.officeAddress.city,
    config.officeAddress.country,
  ]
    .filter(Boolean)
    .join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function ContactInfo({ config }: ContactInfoProps) {
  const { visibility } = config;

  return (
    <address className={styles.details}>
      {visibility.showAddress && config.officeAddress && (
        <div className={styles.detail}>
          <span className={styles.detailLabel}>{t("office")}</span>
          <a href={buildGoogleMapsHref(config)} target="_blank" rel="noopener noreferrer">
            {config.officeAddress.line1}, {config.officeAddress.line2}
            <br />
            {config.officeAddress.city}, {config.officeAddress.country}
          </a>
        </div>
      )}
      {visibility.showPhone && config.phoneDisplay && (
        <div className={styles.detail}>
          <span className={styles.detailLabel}>{t("admissions")}</span>
          <a href={`tel:${config.phone}`} aria-label={config.phoneDisplay}>
            {config.phoneDisplay}
          </a>
        </div>
      )}
      {visibility.showEmail && config.email && (
        <div className={styles.detail}>
          <span className={styles.detailLabel}>{t("email")}</span>
          <a href={`mailto:${config.email}`}>{config.email}</a>
        </div>
      )}
      {visibility.showHours && config.officeHours && (
        <div className={styles.detail}>
          <span className={styles.detailLabel}>{t("hours")}</span>
          <span>{config.officeHours}</span>
        </div>
      )}
    </address>
  );
}
