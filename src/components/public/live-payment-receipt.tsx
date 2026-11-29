"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui";
import { receiptSchema, type Receipt } from "@/lib/payment-receipt";
import { receiptCopy, type ReceiptBranding } from "@/lib/email-operations";
import { formatPoishaToBDT } from "@/lib/money";

export function LivePaymentReceipt({ token, branding }: { token: string; branding: ReceiptBranding }) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function openReceipt() {
    if (controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setPending(true); setError("");
    try {
      const response = await fetch("/api/receipts/access", {
        method: "POST", headers: { "Content-Type": "application/json" },
        cache: "no-store", credentials: "same-origin", referrerPolicy: "no-referrer",
        signal: request.signal, body: JSON.stringify({ token }),
      });
      if (!response.ok) throw new Error("RECEIPT_UNAVAILABLE");
      const data: unknown = await response.json();
      const parsed = receiptSchema.safeParse(data && typeof data === "object" && "receipt" in data ? data.receipt : null);
      if (!parsed.success) throw new Error("RECEIPT_INVALID");
      if (!request.signal.aborted) setReceipt(parsed.data);
    } catch { if (!request.signal.aborted) setError(receiptCopy.error); }
    finally { if (!request.signal.aborted) setPending(false); controller.current = null; }
  }
  const date = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
  return <div className="pt-3">
    {!receipt ? <Button className="min-h-11" variant="outline" isLoading={pending} onClick={() => void openReceipt()}>{pending ? receiptCopy.loading : receiptCopy.open}</Button> :
      <section aria-label={receiptCopy.title} className="space-y-4 rounded-xl border border-border-default bg-surface-card p-4 sm:p-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4">
          <div className="flex items-center gap-4">
            <Image src={branding.logo} alt={branding.name} width={88} height={92} className="h-20 w-20 object-contain" />
            <div><p className="font-semibold text-primary-900">{branding.name}</p><h4 className="text-xl font-bold text-primary-900">{receiptCopy.title}</h4><p className="font-mono text-xs">{receipt.receipt_number}</p></div>
          </div>
          <Button className="min-h-11" variant="ghost" onClick={() => setReceipt(null)}>{receiptCopy.close}</Button>
        </header>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt className="text-text-secondary">Received from</dt><dd>{receipt.full_name}</dd></div>
          <div><dt className="text-text-secondary">Original application</dt><dd className="font-mono">{receipt.public_ref}</dd></div>
          <div><dt className="text-text-secondary">Program</dt><dd>{receipt.course_title}</dd></div>
          <div><dt className="text-text-secondary">Original batch</dt><dd>{receipt.batch_name}</dd></div>
          <div><dt className="text-text-secondary">Payment method</dt><dd>{receipt.payment_method.replaceAll("_", " ")}</dd></div>
          <div><dt className="text-text-secondary">Confirmed (Dhaka)</dt><dd>{date(receipt.confirmed_at)}</dd></div>
          <div><dt className="text-text-secondary">Issued (Dhaka)</dt><dd>{date(receipt.issued_at)}</dd></div>
          {(receipt.transaction_id || receipt.payment_reference) && <div><dt className="text-text-secondary">Payment reference</dt><dd className="break-all">{receipt.transaction_id ?? receipt.payment_reference}</dd></div>}
          {receipt.base_fee_poisha && <div><dt className="text-text-secondary">Recorded fee</dt><dd>{formatPoishaToBDT(receipt.base_fee_poisha)}</dd></div>}
          {receipt.adjustment_poisha && receipt.adjustment_kind && <div><dt className="text-text-secondary">{receipt.adjustment_kind === "discount" ? "Discount" : "Partial waiver"}</dt><dd>{formatPoishaToBDT(receipt.adjustment_poisha)}</dd></div>}
        </dl>
        <p className="flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4 text-lg font-semibold text-primary-900"><span>Verified amount received</span><span>{formatPoishaToBDT(receipt.collected_poisha)}</span></p>
        <p className="text-sm text-text-secondary">{receiptCopy.notice}</p>
        <p className="text-sm text-text-secondary">{branding.email} · {branding.phone}</p>
      </section>}
    {error && <p role="alert" className="mt-2 text-sm text-status-danger-text">{error}</p>}
  </div>;
}
