import React from "react";
import Image from "next/image";
import { Info } from "lucide-react";
import type { Mentor } from "@/lib/content";
import { formatMentorRoleWithCompany, getMentorAvatar, getMentorCompanyLogos } from "@/lib/mentors";
import { mentorDisplayCopy } from "@/lib/mentor-media";
import { CompanyLogo, OfficialCompanyLogo } from "./company-logo";
import styles from "./mentor-showcase.module.css";

export function MentorDisplayCard({
  mentor,
  index = 0,
  active = true,
  priority = false,
  onInfo,
  onControlHover,
}: {
  mentor: Mentor;
  index?: number;
  active?: boolean;
  priority?: boolean;
  onInfo?: () => void;
  onControlHover?: (hovering: boolean) => void;
}) {
  const avatarSrc = getMentorAvatar(mentor, index);
  const companyLogos = getMentorCompanyLogos(mentor);
  const fallbackHistoryLogos =
    companyLogos.length === 0
      ? (mentor.careerHistory?.filter((item) => Boolean(item.logoIcon)).slice(0, 2) ?? [])
      : [];
  return (
    <>
      {/* Upper Portion: Fully Opaque Portrait with subtle specular glass sheen */}
      <div className={styles.deckMedia}>
        <Image
          src={avatarSrc}
          alt={mentor.name}
          fill
          priority={priority}
          unoptimized
          sizes="(max-width: 360px) 87vw, 320px"
        />

        {/* Explicit Info button replacing ambiguous '+' icon */}
        {onInfo && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInfo();
            }}
            onMouseEnter={() => onControlHover?.(true)}
            onMouseLeave={() => onControlHover?.(false)}
            aria-label={mentorDisplayCopy.infoFor(mentor.name)}
            className={styles.deckAction}
            tabIndex={active ? 0 : -1}
          >
            <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{mentorDisplayCopy.info}</span>
          </button>
        )}
      </div>

      <div className={styles.deckBody}>
        <div className="min-w-0">
          <h3 className="font-serif">{mentor.name}</h3>
          <p className="mt-1">{formatMentorRoleWithCompany(mentor)}</p>
        </div>

        {/* Company Logos Only (Official Corporate Marks) */}
        {companyLogos.length > 0 ? (
          <div className="pt-2 border-t border-[var(--border-default)] flex flex-wrap items-center gap-3 min-h-[42px] sm:min-h-[46px]">
            {companyLogos.slice(0, 2).map((logo) => (
              <OfficialCompanyLogo
                key={logo.src}
                src={logo.src}
                alt={logo.alt}
                size="card"
                compact={companyLogos.length > 1}
              />
            ))}
          </div>
        ) : (
          fallbackHistoryLogos.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-default)] flex flex-wrap items-center gap-3 min-h-[42px] sm:min-h-[46px]">
              {fallbackHistoryLogos.map((item, idx) => (
                <CompanyLogo
                  key={idx}
                  name={item.company}
                  logoIcon={item.logoIcon}
                  iconOnly
                  className="text-text-primary"
                />
              ))}
            </div>
          )
        )}
      </div>
    </>
  );
}
