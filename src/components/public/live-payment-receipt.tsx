"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui";
import { receiptSchema, type Receipt } from "@/lib/payment-receipt";
import { receiptCopy, type ReceiptBranding } from "@/lib/email-operations";
import { formatPoishaToBDT } from "@/lib/money";

const collectionKindLabels: Record<string, string> = {
  booking: "Booking deposit",
  full_payment: "Full payment",
  balance_settlement: "Balance settlement",
  installment: "Installment payment",
  staff_manual: "Verified payment",
};

export function LivePaymentReceipt({
  token,
  branding,
  endpoint = "/api/receipts/access",
  buttonLabel = receiptCopy.open,
  allowPdfDownload = false,
}: {
  token: string;
  branding: ReceiptBranding;
  endpoint?: string;
  buttonLabel?: string;
  allowPdfDownload?: boolean;
}) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [pending, setPending] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function openReceipt() {
    if (controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setPending(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        credentials: "same-origin",
        referrerPolicy: "no-referrer",
        signal: request.signal,
        body: JSON.stringify({ token }),
      });
      if (!response.ok) throw new Error("RECEIPT_UNAVAILABLE");
      const data: unknown = await response.json();
      const parsed = receiptSchema.safeParse(
        data && typeof data === "object" && "receipt" in data ? data.receipt : null
      );
      if (!parsed.success) throw new Error("RECEIPT_INVALID");
      if (!request.signal.aborted) setReceipt(parsed.data);
    } catch {
      if (!request.signal.aborted) setError(receiptCopy.error);
    } finally {
      if (!request.signal.aborted) setPending(false);
      controller.current = null;
    }
  }
  async function downloadPdf() {
    if (!allowPdfDownload || downloadingPdf) return;
    setDownloadingPdf(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        credentials: "same-origin",
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ token, format: "pdf" }),
      });
      if (!response.ok) throw new Error("PDF_UNAVAILABLE");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = receipt ? `${receipt.receipt_number}.pdf` : "LNA-payment-receipt.pdf";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(receiptCopy.error);
    } finally {
      setDownloadingPdf(false);
    }
  }
  const date = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka",
    }).format(new Date(value));
  const day = (value: string) =>
    new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(
      new Date(value)
    );
  return (
    <div className="pt-3">
      {!receipt ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="min-h-11"
            variant="outline"
            isLoading={pending}
            onClick={() => void openReceipt()}
          >
            {pending ? receiptCopy.loading : buttonLabel}
          </Button>
          {allowPdfDownload && (
            <Button
              className="min-h-11"
              variant="outline"
              isLoading={downloadingPdf}
              onClick={() => void downloadPdf()}
            >
              {downloadingPdf ? "Preparing PDF..." : "Download PDF"}
            </Button>
          )}
        </div>
      ) : (
        <section
          aria-label={receiptCopy.title}
          className="space-y-4 rounded-xl border border-border-default bg-surface-card p-4 sm:p-6"
        >
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4">
            <div className="flex items-center gap-4">
              <Image
                src={branding.logo}
                alt={branding.name}
                width={88}
                height={92}
                className="h-20 w-20 object-contain"
              />
              <div>
                <p className="font-semibold text-primary-900">{branding.name}</p>
                <h4 className="text-xl font-bold text-primary-900">{receiptCopy.title}</h4>
                <p className="font-mono text-xs">{receipt.receipt_number}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {allowPdfDownload && (
                <Button
                  className="min-h-11"
                  variant="outline"
                  isLoading={downloadingPdf}
                  onClick={() => void downloadPdf()}
                >
                  {downloadingPdf ? "Preparing PDF..." : "Download PDF"}
                </Button>
              )}
              <Button className="min-h-11" variant="ghost" onClick={() => setReceipt(null)}>
                {receiptCopy.close}
              </Button>
            </div>
          </header>
          <dl
            className="grid gap-3 sm:grid-cols-2 tabular-nums"
            style={{ fontVariantNumeric: "tabular-nums slashed-zero" }}
          >
            <div>
              <dt className="text-text-secondary">Received from</dt>
              <dd>{receipt.full_name}</dd>
            </div>
            <div>
              <dt className="text-text-secondary">Original application</dt>
              <dd className="font-mono">{receipt.public_ref}</dd>
            </div>
            <div>
              <dt className="text-text-secondary">Program</dt>
              <dd>{receipt.course_title}</dd>
            </div>
            <div>
              <dt className="text-text-secondary">Original batch</dt>
              <dd>{receipt.batch_name}</dd>
            </div>
            {receipt.collection_kind && (
              <div>
                <dt className="text-text-secondary">Payment type</dt>
                <dd>{collectionKindLabels[receipt.collection_kind] ?? receipt.collection_kind}</dd>
              </div>
            )}
            <div>
              <dt className="text-text-secondary">Payment method</dt>
              <dd>{receipt.payment_method.replaceAll("_", " ")}</dd>
            </div>
            <div>
              <dt className="text-text-secondary">Confirmed (Dhaka)</dt>
              <dd>{date(receipt.confirmed_at)}</dd>
            </div>
            <div>
              <dt className="text-text-secondary">Issued (Dhaka)</dt>
              <dd>{date(receipt.issued_at)}</dd>
            </div>
            {(receipt.transaction_id || receipt.payment_reference) && (
              <div>
                <dt className="text-text-secondary">Payment reference</dt>
                <dd className="break-all">{receipt.transaction_id ?? receipt.payment_reference}</dd>
              </div>
            )}
            {receipt.base_fee_poisha && (
              <div>
                <dt className="text-text-secondary">Recorded fee</dt>
                <dd>{formatPoishaToBDT(receipt.base_fee_poisha)}</dd>
              </div>
            )}
            {receipt.adjustment_poisha && receipt.adjustment_kind && (
              <div>
                <dt className="text-text-secondary">
                  {receipt.adjustment_kind === "discount" ? "Discount" : "Partial waiver"}
                </dt>
                <dd>{formatPoishaToBDT(receipt.adjustment_poisha)}</dd>
              </div>
            )}
            {receipt.agreed_total_fee_poisha && (
              <div>
                <dt className="text-text-secondary">Agreed total fee</dt>
                <dd>{formatPoishaToBDT(receipt.agreed_total_fee_poisha)}</dd>
              </div>
            )}
            {receipt.total_paid_poisha && receipt.collection_kind === "balance_settlement" && (
              <div>
                <dt className="text-text-secondary">Total verified paid</dt>
                <dd>{formatPoishaToBDT(receipt.total_paid_poisha)}</dd>
              </div>
            )}
            {receipt.outstanding_poisha !== undefined && (
              <div>
                <dt className="text-text-secondary">Remaining balance due</dt>
                <dd>{formatPoishaToBDT(receipt.outstanding_poisha)}</dd>
              </div>
            )}
            {receipt.balance_due_at &&
              receipt.outstanding_poisha &&
              BigInt(receipt.outstanding_poisha) > 0n && (
                <div>
                  <dt className="text-text-secondary">Balance due date</dt>
                  <dd>{day(receipt.balance_due_at)}</dd>
                </div>
              )}
          </dl>
          <p
            className="flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4 text-lg font-semibold text-primary-900 tabular-nums"
            style={{ fontVariantNumeric: "tabular-nums slashed-zero" }}
          >
            <span>Verified amount received</span>
            <span>{formatPoishaToBDT(receipt.collected_poisha)}</span>
          </p>
          <p className="text-sm text-text-secondary">{receiptCopy.notice}</p>
          <p className="text-sm text-text-secondary">
            {branding.email} · {branding.phone}
          </p>
        </section>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-status-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
