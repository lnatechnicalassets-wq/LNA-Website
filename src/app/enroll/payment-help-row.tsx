import React from "react";
import Link from "next/link";
import styles from "./enrollment-view.module.css";

function WhatsAppIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={styles.whatsappIcon}
    >
      <path
        d="M20.5 11.5A8.5 8.5 0 0 1 8.1 19l-4.6 1.5 1.5-4.4A8.5 8.5 0 1 1 20.5 11.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.6 9.3c.2-.4.5-.5.8-.5h.6c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.6l-.5.6c-.1.1-.1.3 0 .5a6.6 6.6 0 0 0 2.9 2.6c.2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5v.6c0 .4-.3.8-.7 1-.7.3-1.6.4-2.8-.1a9.8 9.8 0 0 1-5-4.7c-.5-1.1-.4-2-.1-2.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PaymentHelpRow({ supportWhatsappHref }: { supportWhatsappHref?: string | null }) {
  return (
    <div className={styles.paymentHelpRow}>
      <span className={styles.paymentHelpText}>
        <strong>Payment problem?</strong>{" "}
        <Link href="/#contact" className={styles.paymentHelpLink}>
          Contact us
        </Link>
      </span>
      {supportWhatsappHref && (
        <a
          href={supportWhatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.whatsappBtn}
        >
          <WhatsAppIcon />
          <span>WhatsApp</span>
        </a>
      )}
    </div>
  );
}
