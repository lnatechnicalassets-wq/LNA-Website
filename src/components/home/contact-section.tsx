"use client";

import { Reveal } from "@/components/ui/reveal";
import React, { useState, useRef } from "react";
import { ContactConfig } from "@/lib/content";
import { ContactForm } from "./contact-form";
import { ContactInfo } from "./contact-info";

interface ContactSectionProps {
  config: ContactConfig;
}

export function ContactSection({ config }: ContactSectionProps) {
  // Preselect the first category by default
  const [selectedCategory, setSelectedCategory] = useState<string>(
    config.categories[0]?.value || "registration"
  );

  const formRef = useRef<HTMLFormElement>(null);

  return (
    <section
      id="contact"
      aria-label="Contact Us"
      className="relative w-full py-16 sm:py-20 lg:py-24 bg-surface-base border-t border-[#D6E6E9] overflow-hidden scroll-mt-20 font-sans"
    >
      <Reveal className="relative w-full max-w-[86rem] mx-auto px-4 sm:px-6">
        {/* Swiss Editorial Section Header */}
        <div className="mb-10 sm:mb-12 pb-6 border-b border-[#D6E6E9] flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2.5 text-xs font-bold tracking-[0.16em] text-[#086477] uppercase">
              <span className="inline-block w-6 h-px bg-current" aria-hidden="true" />
              <span>{config.eyebrow}</span>
            </p>
            <h2 className="mt-2.5 text-4xl sm:text-5xl lg:text-[52px] font-bold text-[#172E35] tracking-[-0.045em] leading-[1.0]">
              Get in <span className="text-[#086477]">Touch</span>
            </h2>
          </div>
          <p className="text-sm sm:text-base font-medium text-[#3D5A62] leading-relaxed max-w-md">
            {config.description}
          </p>
        </div>

        {/* Prestigious 2-Column Architectural Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Deep-Teal Direct Concierge & Clickable Channels */}
          <div className="lg:col-span-5 w-full">
            <ContactInfo config={config} />
          </div>

          {/* Right Column: Neumorphic Enquiry Form */}
          <div className="lg:col-span-7 w-full rounded-[24px] bg-surface-base border border-[#A7F9EC]/80 shadow-[0_0_14px_rgba(134,248,228,0.16),-8px_-8px_20px_rgba(255,255,255,0.95),8px_10px_24px_rgba(8,75,90,0.11)] p-1">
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
