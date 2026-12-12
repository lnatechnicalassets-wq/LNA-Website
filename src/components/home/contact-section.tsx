"use client";

import { useRef, useState } from "react";
import type { ContactConfig } from "@/lib/content";
import { contactMessage as t } from "@/lib/content/contact";
import { Reveal } from "@/components/ui/reveal";
import { ContactForm } from "./contact-form";
import { ContactInfo } from "./contact-info";
import styles from "./contact-section.module.css";

interface ContactSectionProps {
  config: ContactConfig;
}

export function ContactSection({ config }: ContactSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(
    config.categories[0]?.value || "registration"
  );
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <section id="contact" aria-label={config.eyebrow} className={styles.section}>
      <Reveal className={`lna-home-rail ${styles.reveal}`} variant="contact">
        <div className={styles.layout}>
          <div className={styles.spine} aria-hidden="true">
            <span>{t("spine")}</span>
          </div>

          <div className={styles.introduction}>
            <p className={styles.eyebrow}>{config.eyebrow}</p>
            <h2 className={styles.title}>{config.title}</h2>
            <p className={styles.description}>{config.description}</p>
            <ContactInfo config={config} />
          </div>

          <div className={styles.formPanel}>
            <ContactForm
              categories={config.categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              formRef={formRef}
            />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
