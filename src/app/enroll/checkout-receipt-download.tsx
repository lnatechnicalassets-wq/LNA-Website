"use client";

import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { LoadingIndicator } from "@/components/ui/loading-state";
import { checkoutReceiptCopy } from "@/lib/enrollment/receipt-download";

export function CheckoutReceiptDownload({ reference }: { reference: string }) {
  const busy = useRef(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(false);
  async function download() {
    if (busy.current) return;
    busy.current = true;
    setDownloading(true);
    setError(false);
    try {
      const response = await fetch("/api/receipts/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: reference }),
        cache: "no-store",
      });
      if (!response.ok || response.headers.get("Content-Type") !== "application/pdf")
        throw new Error("RECEIPT_UNAVAILABLE");
      const url = URL.createObjectURL(await response.blob());
      try {
        const a = document.createElement("a");
        a.href = url;
        a.download = `${reference.replace(/^LNA-/, "LNA-R-")}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } finally {
        // Give the browser time to consume the object URL before releasing it.
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setError(true);
    } finally {
      busy.current = false;
      setDownloading(false);
    }
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={downloading}
        aria-busy={downloading || undefined}
        onClick={download}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-lg border border-[#086477] text-[#086477] font-semibold text-sm hover:bg-[#EBF3F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477] disabled:opacity-60"
      >
        {downloading ? <LoadingIndicator /> : <Download className="w-4 h-4" aria-hidden="true" />}
        {downloading ? checkoutReceiptCopy.downloading : checkoutReceiptCopy.download}
      </button>
      {error && (
        <p role="alert" className="text-xs sm:text-sm text-[#991B1B]">
          {checkoutReceiptCopy.unavailable}
        </p>
      )}
    </div>
  );
}
