"use client";

import React, { useId, useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import type { ContactCategoryOption } from "@/lib/content";
import { contactMessage as t } from "@/lib/content/contact";
import { submitContactInquiry } from "@/server/actions/contact";
import type { ContactFormState } from "@/lib/contact-types";
import { usePublicLoading } from "@/components/public/public-loading-controller";
import { LoadingIndicator } from "@/components/ui/loading-state";
import styles from "./contact-section.module.css";

interface ContactFormProps {
  categories: ContactCategoryOption[];
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  formRef?: React.RefObject<HTMLFormElement | null>;
}

export function ContactForm({
  categories,
  selectedCategory,
  onCategoryChange,
  formRef: externalFormRef,
}: ContactFormProps) {
  const { start } = usePublicLoading();
  const submitting = React.useRef(false);
  const [isPending, startTransition] = useTransition();
  const [formState, setFormState] = useState<ContactFormState | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const localFormRef = React.useRef<HTMLFormElement>(null);
  const formRef = externalFormRef || localFormRef;
  const nameId = useId();
  const emailId = useId();
  const phoneId = useId();
  const categoryId = useId();
  const messageId = useId();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || isPending) return;
    const formData = new FormData(event.currentTarget);
    formData.set("category", selectedCategory);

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
  };

  return (
    <div>
      <h3 className={styles.formTitle}>{t("formTitle")}</h3>

      {formState?.success && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 border-l-2 border-primary-700 bg-teal-50 p-4 text-base text-primary-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t("sent")}</p>
            <p>{formState.message}</p>
          </div>
        </div>
      )}
      {formState && !formState.success && formState.error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 border-l-2 border-red-700 bg-red-50 p-4 text-base text-red-900"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t("error")}</p>
            <p>{formState.error}</p>
          </div>
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="hidden" aria-hidden="true">
          <label htmlFor="website_hp">Leave this field blank</label>
          <input type="text" id="website_hp" name="website_hp" tabIndex={-1} autoComplete="off" />
        </div>

        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label htmlFor={nameId}>
              {t("fullName")} <span className={styles.required}>*</span>
            </label>
            <input
              id={nameId}
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("namePlaceholder")}
              aria-invalid={formState?.fieldErrors?.name ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.name ? `${nameId}-error` : undefined}
              className={styles.control}
            />
            {formState?.fieldErrors?.name && (
              <p id={`${nameId}-error`} role="alert" className={styles.fieldError}>
                {formState.fieldErrors.name}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor={emailId}>
              {t("emailAddress")} <span className={styles.required}>*</span>
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("emailPlaceholder")}
              aria-invalid={formState?.fieldErrors?.email ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.email ? `${emailId}-error` : undefined}
              className={styles.control}
            />
            {formState?.fieldErrors?.email && (
              <p id={`${emailId}-error`} role="alert" className={styles.fieldError}>
                {formState.fieldErrors.email}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor={phoneId}>
              {t("phoneNumber")} <span className={styles.optional}>{t("optional")}</span>
            </label>
            <input
              id={phoneId}
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder={t("phonePlaceholder")}
              aria-invalid={formState?.fieldErrors?.phone ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.phone ? `${phoneId}-error` : undefined}
              className={styles.control}
            />
            {formState?.fieldErrors?.phone && (
              <p id={`${phoneId}-error`} role="alert" className={styles.fieldError}>
                {formState.fieldErrors.phone}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor={categoryId}>
              {t("subject")} <span className={styles.required}>*</span>
            </label>
            <div className={styles.selectWrap}>
              <select
                id={categoryId}
                name="category"
                required
                value={selectedCategory}
                onChange={(event) => onCategoryChange(event.target.value)}
                aria-invalid={formState?.fieldErrors?.category ? "true" : undefined}
                aria-describedby={
                  formState?.fieldErrors?.category ? `${categoryId}-error` : undefined
                }
                className={`${styles.control} ${styles.select}`}
              >
                <option value="" disabled>
                  {t("categoryPlaceholder")}
                </option>
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
              <svg
                className={styles.chevron}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="m19 9-7 7-7-7"
                />
              </svg>
            </div>
            {formState?.fieldErrors?.category && (
              <p id={`${categoryId}-error`} role="alert" className={styles.fieldError}>
                {formState.fieldErrors.category}
              </p>
            )}
          </div>

          <div className={`${styles.field} ${styles.messageField}`}>
            <label htmlFor={messageId}>
              {t("message")} <span className={styles.required}>*</span>
            </label>
            <textarea
              id={messageId}
              name="message"
              required
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t("messagePlaceholder")}
              aria-invalid={formState?.fieldErrors?.message ? "true" : undefined}
              aria-describedby={formState?.fieldErrors?.message ? `${messageId}-error` : undefined}
              className={`${styles.control} ${styles.message}`}
            />
            {formState?.fieldErrors?.message && (
              <p id={`${messageId}-error`} role="alert" className={styles.fieldError}>
                {formState.fieldErrors.message}
              </p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          aria-busy={isPending ? "true" : undefined}
          className={styles.submit}
        >
          {isPending ? (
            <>
              <LoadingIndicator />
              <span>{t("sending")}</span>
            </>
          ) : (
            <>
              <span>{t("send")}</span>
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
