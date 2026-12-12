import Image from "next/image";
import type { Partner } from "@/lib/content";
import { Reveal } from "@/components/ui/reveal";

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
    <section
      aria-labelledby="partners-heading"
      className="w-full bg-surface-base py-8 sm:py-9 lg:py-10"
    >
      <Reveal className="lna-home-rail" variant="partners">
        <h2
          id="partners-heading"
          data-reveal-item
          className="text-center font-sans text-xs font-bold uppercase tracking-[0.2em] text-primary-700"
        >
          Our Partners
        </h2>
        <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-4 sm:mt-6 sm:gap-x-8 lg:gap-x-10">
          {visiblePartners.map((partner) => {
            const logo = partner.logoSrc ?? VERIFIED_LOGOS[partner.id];
            return (
              <li
                key={partner.id}
                data-reveal-item
                className="relative min-h-16 w-[calc(50%-0.625rem)] sm:min-h-20 sm:w-[calc(33.333%-1.34rem)] lg:w-[calc(20%-2rem)]"
              >
                {logo ? (
                  <Image
                    src={logo}
                    alt={partner.name}
                    fill
                    sizes="(max-width: 640px) 42vw, (max-width: 1024px) 27vw, (max-width: 1536px) 220px, 320px"
                    className="object-contain px-2 py-2 sm:px-3"
                  />
                ) : (
                  <span className="flex min-h-16 items-center justify-center text-center text-base font-semibold text-primary-900">
                    {partner.name}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Reveal>
    </section>
  );
}

export const PartnersStrip = PartnersSection;
