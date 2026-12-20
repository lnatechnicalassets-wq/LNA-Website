"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import {
  ArrowUpRight,
  Clock3,
  Mail,
  MessageCircle,
  Phone,
  Send,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import type { ContactCategoryOption, ContactConfig } from "@/lib/content";
import type { ContactFormState } from "@/lib/contact-types";
import { contactMessage as t } from "@/lib/content/contact";
import { submitContactInquiry } from "@/server/actions/contact";
import { usePublicLoading } from "@/components/public/public-loading-controller";
import { LoadingIndicator } from "@/components/ui/loading-state";
import { Reveal } from "@/components/ui/reveal";
import styles from "./home-contact-editorial.module.css";

function officeMapUrl(config: ContactConfig): string {
  if (config.mapUrl) return config.mapUrl;
  const address = [
    config.officeAddress.line1,
    config.officeAddress.line2,
    config.officeAddress.city,
    config.officeAddress.country,
  ]
    .filter(Boolean)
    .join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function ContactEditorialForm({ categories }: { categories: ContactCategoryOption[] }) {
  const { start } = usePublicLoading();
  const submitting = useRef(false);
  const [isPending, startTransition] = useTransition();
  const [formState, setFormState] = useState<ContactFormState | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState(categories[0]?.value ?? "registration");
  const [message, setMessage] = useState("");
  const firstNameId = useId();
  const lastNameId = useId();
  const emailId = useId();
  const phoneId = useId();
  const categoryId = useId();
  const messageId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || isPending) return;

    const formData = new FormData(event.currentTarget);
    // The existing server action accepts a single "name" field.
    formData.set("name", `${firstName.trim()} ${lastName.trim()}`.trim());
    formData.set("category", category);
    submitting.current = true;
    const finish = start(t("sending"));

    startTransition(async () => {
      try {
        const result = await submitContactInquiry({ success: false }, formData);
        setFormState(result);
        if (result.success) setMessage("");
      } catch {
        setFormState({ success: false, error: t("unavailable") });
      } finally {
        submitting.current = false;
        finish();
      }
    });
  }

  return (
    <div className={styles.formWrap}>
      {formState?.success && (
        <div role="status" className={styles.successNotice}>
          <CheckCircle2 aria-hidden="true" />
          <div>
            <strong>{t("sent")}</strong>
            <p>{formState.message}</p>
          </div>
        </div>
      )}
      {formState && !formState.success && formState.error && (
        <div role="alert" className={styles.errorNotice}>
          <AlertCircle aria-hidden="true" />
          <div>
            <strong>{t("error")}</strong>
            <p>{formState.error}</p>
          </div>
        </div>
      )}
      <form noValidate onSubmit={handleSubmit}>
        <div className={styles.honeypot} aria-hidden="true">
          <label htmlFor="editorial_website_hp">Leave this field blank</label>
          <input
            type="text"
            id="editorial_website_hp"
            name="website_hp"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label htmlFor={firstNameId}>
              First name <span className={styles.required}>*</span>
            </label>
            <input
              id={firstNameId}
              type="text"
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              placeholder="Your first name"
              required
              maxLength={65}
              aria-invalid={formState?.fieldErrors?.name ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.name ? `${firstNameId}-error` : undefined}
            />
            {formState?.fieldErrors?.name && (
              <p className={styles.fieldError} id={`${firstNameId}-error`} role="alert">
                {formState.fieldErrors.name}
              </p>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor={lastNameId}>
              Last name <span className={styles.required}>*</span>
            </label>
            <input
              id={lastNameId}
              type="text"
              autoComplete="family-name"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              placeholder="Your last name"
              required
              maxLength={65}
            />
          </div>
          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor={emailId}>
              Email <span className={styles.required}>*</span>
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              aria-invalid={formState?.fieldErrors?.email ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.email ? `${emailId}-error` : undefined}
            />
            {formState?.fieldErrors?.email && (
              <p className={styles.fieldError} id={`${emailId}-error`} role="alert">
                {formState.fieldErrors.email}
              </p>
            )}
          </div>
          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor={phoneId}>
              Phone number <span className={styles.optional}>(optional)</span>
            </label>
            <input
              id={phoneId}
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+880 1XXXXXXXXX"
              aria-invalid={formState?.fieldErrors?.phone ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.phone ? `${phoneId}-error` : undefined}
            />
            {formState?.fieldErrors?.phone && (
              <p className={styles.fieldError} id={`${phoneId}-error`} role="alert">
                {formState.fieldErrors.phone}
              </p>
            )}
          </div>
          <div className={`${styles.field} ${styles.fullWidth} ${styles.topic}`}>
            <label htmlFor={categoryId}>Enquiry topic</label>
            <select
              id={categoryId}
              name="category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              required
              aria-invalid={formState?.fieldErrors?.category ? "true" : undefined}
              aria-describedby={
                formState?.fieldErrors?.category ? `${categoryId}-error` : undefined
              }
            >
              {categories.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {formState?.fieldErrors?.category && (
              <p className={styles.fieldError} id={`${categoryId}-error`} role="alert">
                {formState.fieldErrors.category}
              </p>
            )}
          </div>
          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor={messageId}>
              Message <span className={styles.required}>*</span>
            </label>
            <textarea
              id={messageId}
              name="message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="How can we help you?"
              rows={4}
              required
              maxLength={2000}
              aria-invalid={formState?.fieldErrors?.message ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.message ? `${messageId}-error` : undefined}
            />
            {formState?.fieldErrors?.message && (
              <p className={styles.fieldError} id={`${messageId}-error`} role="alert">
                {formState.fieldErrors.message}
              </p>
            )}
          </div>
        </div>
        <button
          type="submit"
          className={styles.submit}
          disabled={isPending}
          aria-busy={isPending || undefined}
        >
          {isPending ? <LoadingIndicator /> : null}
          <span>{isPending ? t("sending") : t("send")}</span>
          {!isPending && <Send aria-hidden="true" />}
        </button>
      </form>
    </div>
  );
}

/** Homepage contact presentation; preserves the existing inquiry server action and field schema. */
export function ContactSection({ config }: { config: ContactConfig }) {
  const { visibility } = config;
  const hoursSeparator = config.officeHours.indexOf(": ");
  const officeDays =
    hoursSeparator === -1 ? config.officeHours : config.officeHours.slice(0, hoursSeparator);
  const officeTime = hoursSeparator === -1 ? "" : config.officeHours.slice(hoursSeparator + 2);

  return (
    <section id="contact" aria-label={config.eyebrow} className={styles.section}>
      <Reveal variant="contact" className={`lna-home-rail ${styles.reveal}`}>
        <div className={styles.layout}>
          <div className={styles.intro}>
            <span className={styles.introRule} aria-hidden="true" />
            <h2 className={styles.heading}>
              Contact <em>us.</em>
            </h2>
            <p className={styles.lead}>Have a question? We&rsquo;re here to help.</p>

            <address className={styles.contactMethods}>
              {visibility.showPhone && !!config.phoneDisplay && (
                <a
                  className={styles.contactLink}
                  href={`tel:${config.phone}`}
                  aria-label={`Call ${config.phoneDisplay}`}
                >
                  <Phone aria-hidden="true" />
                  <strong>{config.phoneDisplay}</strong>
                  <ArrowUpRight className={styles.endIcon} aria-hidden="true" />
                </a>
              )}
              {visibility.showEmail && !!config.email && (
                <a
                  className={`${styles.contactLink} ${styles.emailLink}`}
                  href={`mailto:${config.email}`}
                >
                  <Mail aria-hidden="true" />
                  <strong>{config.email}</strong>
                  <ArrowUpRight className={styles.endIcon} aria-hidden="true" />
                </a>
              )}
              {!!config.whatsapp && (
                <a
                  className={styles.contactLink}
                  href={config.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className={styles.whatsappIcon} aria-hidden="true" />
                  <strong>Chat on WhatsApp</strong>
                  <ArrowUpRight className={styles.endIcon} aria-hidden="true" />
                </a>
              )}
              {visibility.showHours && !!config.officeHours && (
                <div className={styles.hours}>
                  <Clock3 aria-hidden="true" />
                  <div>
                    <strong>Support hours</strong>
                    <span>{officeDays}</span>
                    {officeTime && <span>{officeTime}</span>}
                  </div>
                </div>
              )}
              {visibility.showAddress && !!config.officeAddress && (
                <a
                  className={styles.office}
                  href={officeMapUrl(config)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>
                    {config.officeAddress.line1}, {config.officeAddress.line2},{" "}
                    {config.officeAddress.city}
                  </span>
                  <ArrowUpRight aria-hidden="true" />
                </a>
              )}
            </address>
          </div>
          <div className={styles.formPanel}>
            <ContactEditorialForm categories={config.categories} />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
