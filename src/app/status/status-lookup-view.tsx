"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePublicLoading } from "@/components/public/public-loading-controller";
import Link from "next/link";
import { LivePaymentReceipt } from "@/components/public/live-payment-receipt";
import type { ReceiptBranding } from "@/lib/email-operations";
import { useSearchParams } from "next/navigation";
import { formatPoishaToBDT } from "@/lib/money";
import {
  recoveryNotice,
  recoveryPaymentLabels,
  recoveryRequestSchema,
  recoveryResultSchema,
  recoveryStatusLabels,
  type RecoveredApplication,
} from "@/lib/enrollment/recovery";

const collectionKindLabels: Record<string, string> = {
  booking: "Booking deposit",
  full_payment: "Full payment",
  balance_settlement: "Balance settlement",
  installment: "Installment payment",
  staff_manual: "Verified payment",
};

const paymentOptionLabels: Record<string, string> = {
  booking: "Early-bird booking",
  full_payment: "Full payment",
  free: "Complimentary enrollment",
};

function formatDhakaDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  }).format(new Date(iso));
}

const fieldClass =
  "w-full min-h-11 rounded-lg border border-[#73939C] bg-white px-3 py-2 text-base sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]";
const buttonClass =
  "min-h-11 rounded-lg bg-[#107C6A] px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#0B5C4F] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]";
const secondaryButtonClass =
  "min-h-11 rounded-lg border border-[#1D5C82] bg-white px-4 py-2.5 text-sm font-semibold text-[#1D5C82] transition-colors duration-150 hover:bg-[#F3F8FA] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]";
export function StatusLookupView({
  enabled = false,
  receiptBranding,
  onNavigate,
}: {
  enabled?: boolean;
  receiptBranding?: ReceiptBranding;
  onNavigate?: (url: string) => void;
}) {
  const params = useSearchParams();
  const { start } = usePublicLoading();
  const submitting = useRef(false);
  const [reference, setReference] = useState(params.get("ref") ?? "");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [applications, setApplications] = useState<RecoveredApplication[] | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [actionRef, setActionRef] = useState<string | null>(null);
  const [verifyOutcomes, setVerifyOutcomes] = useState<
    Record<string, { outcome: string; message: string }>
  >({});
  useEffect(() => {
    const candidate = new URLSearchParams(window.location.hash.slice(1)).get("recovery");
    if (candidate && /^[a-f0-9]{64}$/.test(candidate)) {
      setToken(candidate);
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search
      );
    }
  }, []);

  async function submit(action: "request" | "redeem") {
    if (submitting.current || pending || !enabled) return;
    const input = recoveryRequestSchema.safeParse(
      action === "request" ? { action, email, reference } : { action, token }
    );
    if (!input.success) {
      setError("Enter a valid email and, if supplied, LNA Application ID.");
      return;
    }
    submitting.current = true;
    const finish = start(
      action === "request" ? "Sending your secure link" : "Checking your application"
    );
    setPending(true);
    setError("");
    setMessage("");
    setApplications(null);
    try {
      const response = await fetch("/api/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.data),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const reason =
          data && typeof data === "object" && "message" in data && typeof data.message === "string"
            ? data.message
            : "Unable to check your application.";
        if (action === "redeem" && response.status === 400) setToken("");
        throw new Error(reason);
      }
      if (action === "request") setMessage(recoveryNotice);
      else {
        setApplications(recoveryResultSchema.parse(data).applications);
        setToken("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Try again later.");
    } finally {
      submitting.current = false;
      finish();
      setPending(false);
    }
  }

  async function handlePayBalance(item: RecoveredApplication) {
    const obligation = item.financialObligation;
    if (!obligation?.balancePaymentToken || actionRef || pending) return;
    const expectedOutstandingPoisha = Number(obligation.outstandingPoisha);
    if (!Number.isSafeInteger(expectedOutstandingPoisha) || expectedOutstandingPoisha <= 0) {
      setError("Invalid balance amount. Request a fresh link from Application Status.");
      return;
    }
    setActionRef(item.reference);
    setError("");
    const finish = start("Preparing bKash checkout");
    try {
      const response = await fetch("/api/status/pay-balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          balancePaymentToken: obligation.balancePaymentToken,
          expectedOutstandingPoisha,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        checkoutUrl?: string;
        message?: string;
      } | null;
      if (!response.ok || !data?.checkoutUrl) {
        throw new Error(data?.message || "Unable to launch balance checkout right now.");
      }
      if (onNavigate) {
        onNavigate(data.checkoutUrl);
      } else {
        window.location.assign(data.checkoutUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to launch balance checkout.");
    } finally {
      finish();
      setActionRef(null);
    }
  }

  async function handleVerifyPending(item: RecoveredApplication) {
    const pendingVerifyToken = item.financialObligation?.pendingVerifyToken;
    if (!pendingVerifyToken || actionRef || pending) return;
    setActionRef(item.reference);
    setError("");
    const finish = start("Checking bKash payment status");
    try {
      const response = await fetch("/api/status/verify-pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pendingVerifyToken }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        outcome?: string;
        message?: string;
      } | null;
      if (!response.ok || !data?.outcome || !data?.message) {
        throw new Error(data?.message || "Unable to verify payment status right now.");
      }
      setVerifyOutcomes((prev) => ({
        ...prev,
        [item.reference]: { outcome: data.outcome!, message: data.message! },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to verify payment status.");
    } finally {
      finish();
      setActionRef(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#F6FAFA] px-4 py-10 text-[#172E35] sm:py-16">
      <div className="mx-auto max-w-xl space-y-5">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">Find My Application</h1>
          <p className="text-sm text-[#526E77]">
            Check your registration and payment status using the email address you provided when
            applying.
          </p>
        </header>
        <section className="space-y-4 rounded-xl border border-[#C5E2E5] bg-white p-5 sm:p-6">
          {!enabled ? (
            <p role="status">
              Application status lookup is currently unavailable. Contact Lead Nation Academy for
              help.
            </p>
          ) : token ? (
            <>
              <h2 className="font-semibold">Open your applications</h2>
              <p className="text-sm">
                This secure email link can be used once. Continue to see the latest status.
              </p>
              <button
                className={buttonClass}
                disabled={pending}
                onClick={() => void submit("redeem")}
              >
                {pending ? "Checking…" : "View application status"}
              </button>
              <button
                className="block text-sm underline"
                disabled={pending}
                onClick={() => {
                  setToken("");
                  setError("");
                }}
              >
                Request a new link
              </button>
            </>
          ) : applications ? (
            <>
              <h2 className="font-semibold">Your applications</h2>
              <ul className="divide-y divide-[#C5E2E5]">
                {applications.map((item) => {
                  const obligation = item.financialObligation;
                  const outstanding = obligation ? BigInt(obligation.outstandingPoisha) : 0n;
                  const verifiedNote = verifyOutcomes[item.reference];
                  const isBusy = actionRef === item.reference;
                  return (
                    <li key={item.reference} className="space-y-3 py-5 text-sm">
                      <div>
                        <p className="font-mono text-xs text-[#526E77]">{item.reference}</p>
                        <h3 className="text-base font-semibold text-[#102C3B]">{item.course}</h3>
                        <p className="text-[#3C5662]">{item.batch}</p>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-[#107C6A]">
                          {recoveryStatusLabels[item.status]}
                        </p>
                        <p className="text-[#102C3B]">
                          {recoveryPaymentLabels[item.paymentStatus]}
                        </p>
                      </div>

                      {obligation && (
                        <div
                          className="space-y-3 rounded-lg border border-[#D7E2E7] bg-[#F7FAFB] p-4 tabular-nums"
                          style={{ fontVariantNumeric: "tabular-nums slashed-zero" }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7E2E7] pb-2">
                            <span className="text-xs font-semibold uppercase tracking-wide text-[#1D5C82]">
                              Financial summary
                            </span>
                            <span className="text-xs font-medium text-[#102C3B]">
                              {paymentOptionLabels[obligation.paymentOption] ??
                                obligation.paymentOption}
                            </span>
                          </div>
                          <dl className="grid gap-2 sm:grid-cols-2">
                            <div>
                              <dt className="text-xs text-[#526E77]">Agreed total fee</dt>
                              <dd className="font-semibold text-[#102C3B]">
                                {formatPoishaToBDT(obligation.agreedTotalFeePoisha)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-[#526E77]">Verified paid</dt>
                              <dd className="font-semibold text-[#107C6A]">
                                {formatPoishaToBDT(obligation.verifiedPaidPoisha)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-[#526E77]">Remaining balance due</dt>
                              <dd className="font-semibold text-[#102C3B]">
                                {formatPoishaToBDT(obligation.outstandingPoisha)}
                              </dd>
                            </div>
                            {outstanding > 0n && (
                              <div>
                                <dt className="text-xs text-[#526E77]">Balance due date</dt>
                                <dd className="font-medium text-[#102C3B]">
                                  {obligation.agreedBalanceDueAt
                                    ? formatDhakaDate(obligation.agreedBalanceDueAt)
                                    : "To be confirmed"}
                                </dd>
                              </div>
                            )}
                          </dl>

                          {obligation.hasUnresolvedAttempt && (
                            <p
                              role="status"
                              className="rounded-md border border-[#F0D5C2] bg-[#FFF8F3] px-3 py-2 text-xs text-[#8C3B07]"
                            >
                              A previous payment attempt is pending confirmation. Check its status
                              before starting another payment.
                            </p>
                          )}

                          {verifiedNote && (
                            <p
                              role="status"
                              className="rounded-md border border-[#C7DFD9] bg-[#F1F9F7] px-3 py-2 text-xs font-medium text-[#102C3B]"
                            >
                              {verifiedNote.message}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            {obligation.canPayBalance &&
                              obligation.balancePaymentToken &&
                              outstanding > 0n && (
                                <button
                                  type="button"
                                  className={buttonClass}
                                  disabled={pending || isBusy}
                                  onClick={() => void handlePayBalance(item)}
                                >
                                  {isBusy
                                    ? "Opening bKash..."
                                    : `Pay remaining balance · ${formatPoishaToBDT(obligation.outstandingPoisha)}`}
                                </button>
                              )}
                            {obligation.hasUnresolvedAttempt && obligation.pendingVerifyToken && (
                              <button
                                type="button"
                                className={secondaryButtonClass}
                                disabled={pending || isBusy}
                                onClick={() => void handleVerifyPending(item)}
                              >
                                {isBusy ? "Checking..." : "Check payment status"}
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {item.collectionReceipts && item.collectionReceipts.length > 0 ? (
                        <div className="space-y-2 pt-1">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#526E77]">
                            Verified payment receipts
                          </h4>
                          <ul className="space-y-2">
                            {item.collectionReceipts.map((col) => (
                              <li
                                key={col.collectionId}
                                className="rounded-lg border border-[#D7E2E7] p-3 tabular-nums"
                                style={{ fontVariantNumeric: "tabular-nums slashed-zero" }}
                              >
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span className="font-mono text-xs font-semibold text-[#102C3B]">
                                    {col.receiptNumber}
                                  </span>
                                  <span className="font-semibold text-[#107C6A]">
                                    {formatPoishaToBDT(col.collectedPoisha)}
                                  </span>
                                </div>
                                <p className="text-xs text-[#526E77]">
                                  {collectionKindLabels[col.collectionKind] ?? col.collectionKind} ·{" "}
                                  {formatDhakaDate(col.collectedAt)}
                                </p>
                                {receiptBranding && (
                                  <LivePaymentReceipt
                                    token={col.receiptToken}
                                    branding={receiptBranding}
                                    endpoint="/api/receipts/collection"
                                    buttonLabel="View receipt"
                                    allowPdfDownload
                                  />
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        item.receiptToken &&
                        receiptBranding && (
                          <LivePaymentReceipt
                            token={item.receiptToken}
                            branding={receiptBranding}
                          />
                        )
                      )}

                      {item.status === "moved" && (
                        <p>
                          Previous admission. Check your latest linked application; request a fresh
                          secure link if needed.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-sm text-[#526E77]">
                Up to 20 recent applications are shown. If a payment is pending or under review, do
                not pay again until Admissions confirms the previous payment status.
              </p>
              <button
                className="text-sm underline"
                onClick={() => {
                  setApplications(null);
                  setEmail("");
                  setReference("");
                }}
              >
                Check another application
              </button>
            </>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void submit("request");
              }}
            >
              <label className="block space-y-1 text-sm font-medium">
                <span>Email address</span>
                <input
                  type="email"
                  className={fieldClass}
                  required
                  autoComplete="email"
                  maxLength={160}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={pending}
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                <span>LNA Application ID (optional)</span>
                <input
                  className={fieldClass}
                  maxLength={32}
                  placeholder="LNA-XXXX-XXXX"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  disabled={pending}
                />
              </label>
              <button className={buttonClass} type="submit" disabled={pending}>
                {pending ? "Requesting…" : "Send secure link"}
              </button>
            </form>
          )}
          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </section>
        <p className="text-sm text-[#526E77]">
          Need help or used the wrong email?{" "}
          <Link href="/about" className="font-medium underline">
            Contact Lead Nation Academy.
          </Link>
        </p>
        <Link href="/#courses" className="text-sm font-medium text-[#086477] underline">
          Browse courses
        </Link>
      </div>
    </main>
  );
}
