import Image from "next/image";
import type { Partner } from "@/lib/content";
import { Reveal } from "@/components/ui/reveal";
import styles from "./partners-section.module.css";

export interface PartnersSectionProps {
  partners: Partner[];
}

const EXCLUDED_PARTNER_IDS = new Set(["partner-goyara", "partner-unicert"]);
const VERIFIED_LOGOS: Record<string, string> = {
  "partner-btrc": "/images/partners/btrc.png",
  "partner-sheba": "/images/partners/sheba.png",
  "partner-ictd": "/images/partners/ictd.png",
  "partner-ecourier": "/images/partners/ecourier.png",
  "partner-triptakerz": "/images/partners/triptakerz.png",
  "partner-aiub": "/images/partners/aiub.webp",
  "partner-wub": "/images/partners/wub.png",
  "partner-adust": "/images/partners/adust.png",
  "partner-cub": "/images/partners/cub.jpg",
  "partner-uttara-university": "/images/partners/uttara-university.jpg",
  "partner-begum-badrunnessa": "/images/partners/begum-badrunnessa-college.png",
  "partner-transfotech-academy": "/images/partners/transfotech-academy.png",
  "partner-fresh-today": "/images/partners/fresh-today.png",
  "partner-tss": "/images/partners/tss.png",
};

/** A still, readable partner ledger. No automatic movement or pause control is needed. */
export function PartnersSection({ partners }: PartnersSectionProps) {
  const visiblePartners = (partners ?? []).filter((partner) => {
    const name = partner.name.trim().toLowerCase();
    return (
      !partner.isPlaceholder &&
      partner.provenance.class === "A" &&
      partner.provenance.verified &&
      !EXCLUDED_PARTNER_IDS.has(partner.id) &&
      !name.includes("goyara") &&
      !name.includes("unicert")
    );
  });
  if (visiblePartners.length === 0) return null;

  return (
    <section aria-labelledby="partners-heading" className={styles.section}>
      <Reveal className="lna-home-rail" variant="partners">
        <div className={styles.bar}>
          <div className={styles.labelBlock}>
            <span className={styles.accentRule} aria-hidden="true" />
            <h2 id="partners-heading" data-reveal-item className={styles.heading}>
              Our Partners
            </h2>
          </div>
          <div className={styles.viewport}>
            <div className={styles.track}>
              <ul className={styles.list}>
                {visiblePartners.map((partner) => {
                  const logo = partner.logoSrc ?? VERIFIED_LOGOS[partner.id];
                  return (
                    <li
                      key={partner.id}
                      data-reveal-item
                      data-partner={partner.id}
                      className={styles.item}
                    >
                      {logo ? (
                        <Image
                          src={logo}
                          alt={partner.name}
                          fill
                          sizes="(max-width: 640px) 42vw, (max-width: 1024px) 22vw, 200px"
                          className={styles.logo}
                        />
                      ) : (
                        <span className={styles.fallback}>{partner.name}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <ul className={[styles.list, styles.duplicate].join(" ")} aria-hidden="true">
                {visiblePartners.map((partner) => {
                  const logo = partner.logoSrc ?? VERIFIED_LOGOS[partner.id];
                  return (
                    <li key={`${partner.id}-dup`} data-partner={partner.id} className={styles.item}>
                      {logo ? (
                        <Image
                          src={logo}
                          alt=""
                          fill
                          sizes="(max-width: 640px) 42vw, (max-width: 1024px) 22vw, 200px"
                          className={styles.logo}
                        />
                      ) : (
                        <span className={styles.fallback}>{partner.name}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export const PartnersStrip = PartnersSection;
