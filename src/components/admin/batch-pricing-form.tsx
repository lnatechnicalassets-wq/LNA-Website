"use client";

import React, { useActionState, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, History } from "lucide-react";
import {
  formatBdtLabel,
  formatDhakaDate,
  resolveBatchPricing,
  type BatchPricingConfig,
} from "@/lib/enrollment/pricing";
import { poishaToTakaString, takaStringToPoisha } from "@/lib/money";
import type { BatchPricingWorkspaceData } from "@/server/admin/batch-pricing";
import type { BatchPricingActionState } from "@/app/admin/catalog/[section]/[id]/edit/batch-pricing-actions";

const inputClass =
  "min-h-11 w-full rounded-lg border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600";

function toDhakaLocalInput(iso: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  // Shift UTC ms by +06:00 for Asia/Dhaka datetime-local display
  const dhakaDate = new Date(ms + 6 * 60 * 60 * 1000);
  return dhakaDate.toISOString().slice(0, 16);
}

function parseSafeBdtInput(value: string): bigint | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return takaStringToPoisha(trimmed);
  } catch {
    return null;
  }
}

export function BatchPricingForm({
  workspace,
  save,
}: {
  workspace: BatchPricingWorkspaceData;
  save: (prev: BatchPricingActionState, form: FormData) => Promise<BatchPricingActionState>;
}) {
  const [state, action, pending] = useActionState(save, {});
  const cur = workspace.current;

  const [regularBdt, setRegularBdt] = useState(() =>
    poishaToTakaString(cur.regularFeePoisha).replace(/\.00$/, "")
  );
  const [earlyBirdBdt, setEarlyBirdBdt] = useState(() =>
    cur.earlyBirdFeePoisha ? poishaToTakaString(cur.earlyBirdFeePoisha).replace(/\.00$/, "") : ""
  );
  const [earlyStarts, setEarlyStarts] = useState(() => toDhakaLocalInput(cur.earlyBirdStartsAt));
  const [earlyEnds, setEarlyEnds] = useState(() => toDhakaLocalInput(cur.earlyBirdEndsAt));
  const [bookingEnabled, setBookingEnabled] = useState(cur.bookingEnabled);
  const [bookingBdt, setBookingBdt] = useState(() =>
    cur.bookingAmountPoisha ? poishaToTakaString(cur.bookingAmountPoisha).replace(/\.00$/, "") : ""
  );
  const [balanceDue, setBalanceDue] = useState(() => toDhakaLocalInput(cur.balanceDueAt));
  const [fullPaymentEnabled, setFullPaymentEnabled] = useState(cur.fullPaymentEnabled);
  const [installmentsEnabled, setInstallmentsEnabled] = useState(cur.installmentsEnabled);
  const [earlyInstBdt, setEarlyInstBdt] = useState(() =>
    cur.earlyBirdInstallmentAmountPoisha
      ? poishaToTakaString(cur.earlyBirdInstallmentAmountPoisha).replace(/\.00$/, "")
      : ""
  );
  const [regInstBdt, setRegInstBdt] = useState(() =>
    cur.regularInstallmentAmountPoisha
      ? poishaToTakaString(cur.regularInstallmentAmountPoisha).replace(/\.00$/, "")
      : ""
  );
  const [instDue, setInstDue] = useState(() => toDhakaLocalInput(cur.installmentDueAt));

  const preview = useMemo(() => {
    const reg = parseSafeBdtInput(regularBdt) ?? 0n;
    const early = parseSafeBdtInput(earlyBirdBdt);
    const book = parseSafeBdtInput(bookingBdt);
    const eInst = parseSafeBdtInput(earlyInstBdt);
    const rInst = parseSafeBdtInput(regInstBdt);
    const config: BatchPricingConfig = {
      id: "preview",
      batchId: workspace.batchId,
      versionNumber: cur.versionNumber + 1,
      regularFeePoisha: reg,
      earlyBirdFeePoisha: early,
      earlyBirdStartsAt: earlyStarts ? `${earlyStarts}:00+06:00` : null,
      earlyBirdEndsAt: earlyEnds ? `${earlyEnds}:59+06:00` : null,
      bookingEnabled,
      bookingAmountPoisha: book,
      balanceDueAt: balanceDue ? `${balanceDue}:00+06:00` : null,
      fullPaymentEnabled,
      installmentsEnabled,
      earlyBirdInstallmentAmountPoisha: eInst,
      regularInstallmentAmountPoisha: rInst,
      installmentDueAt: instDue ? `${instDue}:00+06:00` : null,
    };
    return {
      earlyBirdOffer: resolveBatchPricing(config, Date.now(), { checkoutMode: "live" }),
      postCutoffOffer: config.earlyBirdEndsAt
        ? resolveBatchPricing(config, Date.parse(config.earlyBirdEndsAt) + 60_000, {
            checkoutMode: "live",
          })
        : null,
    };
  }, [
    regularBdt,
    earlyBirdBdt,
    earlyStarts,
    earlyEnds,
    bookingEnabled,
    bookingBdt,
    balanceDue,
    fullPaymentEnabled,
    installmentsEnabled,
    earlyInstBdt,
    regInstBdt,
    instDue,
    workspace.batchId,
    cur.versionNumber,
  ]);

  return (
    <form action={action} className="space-y-6">
      <input
        type="hidden"
        name="isAcceptingApplications"
        value={workspace.isAcceptingApplications ? "true" : "false"}
      />

      {state.message && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-status-danger-text"
        >
          {state.message}
        </p>
      )}

      {workspace.migrationReady === false && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-status-danger-text"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <strong>Database migration pending:</strong> Versioned pricing tables (
            <code>20261231100000_payment_redesign_obligations_and_pricing</code>) are not yet
            applied to this Supabase project. Complete database verification and apply the migration
            before publishing pricing updates or enabling live booking.
          </div>
        </div>
      )}

      {bookingEnabled && !balanceDue && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <strong>Remaining balance deadline required before live booking:</strong> Keep this
            batch closed to public live payments until you set a confirmed balance due date, or
            saving will require the deadline first.
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="pricing-regular-fee"
            className="block text-sm font-semibold text-primary-900"
          >
            Regular total course fee (BDT)
          </label>
          <input
            id="pricing-regular-fee"
            name="regularFeeBdt"
            type="text"
            inputMode="decimal"
            required
            value={regularBdt}
            onChange={(e) => setRegularBdt(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="pricing-early-fee"
            className="block text-sm font-semibold text-primary-900"
          >
            Early-bird total fee (BDT, optional)
          </label>
          <input
            id="pricing-early-fee"
            name="earlyBirdFeeBdt"
            type="text"
            inputMode="decimal"
            value={earlyBirdBdt}
            onChange={(e) => setEarlyBirdBdt(e.target.value)}
            placeholder="e.g. 7500"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="pricing-eb-start"
            className="block text-sm font-semibold text-primary-900"
          >
            Early-bird starts (Asia/Dhaka)
          </label>
          <input
            id="pricing-eb-start"
            name="earlyBirdStartsAt"
            type="datetime-local"
            value={earlyStarts}
            onChange={(e) => setEarlyStarts(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pricing-eb-end" className="block text-sm font-semibold text-primary-900">
            Early-bird ends (Asia/Dhaka)
          </label>
          <input
            id="pricing-eb-end"
            name="earlyBirdEndsAt"
            type="datetime-local"
            value={earlyEnds}
            onChange={(e) => setEarlyEnds(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {/* Booking & Full payment controls */}
      <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-subtle p-4">
        <h3 className="text-sm font-bold uppercase tracking-wide text-primary-900">
          Public Payment Options
        </h3>

        <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-primary-900">
          <input
            type="checkbox"
            name="fullPaymentEnabled"
            checked={fullPaymentEnabled}
            onChange={(e) => setFullPaymentEnabled(e.target.checked)}
            className="size-4 accent-primary-700"
          />
          Enable Full Payment option
        </label>

        <div className="space-y-3 border-t border-border-subtle pt-3">
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-primary-900">
            <input
              type="checkbox"
              name="bookingEnabled"
              checked={bookingEnabled}
              onChange={(e) => setBookingEnabled(e.target.checked)}
              className="size-4 accent-primary-700"
            />
            Enable Booking Deposit option
          </label>

          {bookingEnabled && (
            <div className="grid gap-4 pl-7 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="pricing-booking-amount"
                  className="block text-xs font-semibold text-primary-900"
                >
                  Booking deposit amount (BDT)
                </label>
                <input
                  id="pricing-booking-amount"
                  name="bookingAmountBdt"
                  type="text"
                  inputMode="decimal"
                  value={bookingBdt}
                  onChange={(e) => setBookingBdt(e.target.value)}
                  placeholder="e.g. 1000"
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="pricing-balance-due"
                  className="block text-xs font-semibold text-primary-900"
                >
                  Remaining balance deadline (Asia/Dhaka)
                </label>
                <input
                  id="pricing-balance-due"
                  name="balanceDueAt"
                  type="datetime-local"
                  value={balanceDue}
                  onChange={(e) => setBalanceDue(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}
        </div>

        {/* Hidden / Disabled-by-default Installments */}
        <div className="space-y-3 border-t border-border-subtle pt-3">
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-primary-900">
            <input
              type="checkbox"
              name="installmentsEnabled"
              checked={installmentsEnabled}
              onChange={(e) => setInstallmentsEnabled(e.target.checked)}
              className="size-4 accent-primary-700"
            />
            <span>
              Enable Installment option{" "}
              <span className="text-xs text-text-secondary">(disabled by default)</span>
            </span>
          </label>

          {installmentsEnabled && (
            <div className="grid gap-4 pl-7 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="pricing-inst-eb"
                  className="block text-xs font-semibold text-primary-900"
                >
                  Early-bird 1st installment (BDT)
                </label>
                <input
                  id="pricing-inst-eb"
                  name="earlyBirdInstallmentBdt"
                  type="text"
                  inputMode="decimal"
                  value={earlyInstBdt}
                  onChange={(e) => setEarlyInstBdt(e.target.value)}
                  placeholder="e.g. 3500"
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="pricing-inst-reg"
                  className="block text-xs font-semibold text-primary-900"
                >
                  Regular 1st installment (BDT)
                </label>
                <input
                  id="pricing-inst-reg"
                  name="regularInstallmentBdt"
                  type="text"
                  inputMode="decimal"
                  value={regInstBdt}
                  onChange={(e) => setRegInstBdt(e.target.value)}
                  placeholder="e.g. 4500"
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="pricing-inst-due"
                  className="block text-xs font-semibold text-primary-900"
                >
                  Installment balance deadline (Asia/Dhaka)
                </label>
                <input
                  id="pricing-inst-due"
                  name="installmentDueAt"
                  type="datetime-local"
                  value={instDue}
                  onChange={(e) => setInstDue(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Preview Panel */}
      <div className="space-y-3 rounded-xl border border-border-default bg-white p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-primary-900">
          <Eye className="size-4 text-primary-700" aria-hidden="true" />
          <span>Pre-publish student offer preview (Asia/Dhaka)</span>
        </div>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-lg bg-surface-subtle p-3 space-y-1">
            <p className="font-bold text-primary-900">Current active window</p>
            {preview.earlyBirdOffer.options.map((opt) => (
              <p key={opt.option} className="text-text-secondary">
                <span className="font-semibold text-primary-900">
                  {opt.option.replace("_", " ")}:
                </span>{" "}
                Pay {formatBdtLabel(opt.payTodayPoisha)} today · Total{" "}
                {formatBdtLabel(opt.totalFeePoisha)} · Balance{" "}
                {formatBdtLabel(opt.remainingBalancePoisha)}
                {opt.option === "booking" && (
                  <>
                    {" "}
                    (
                    {opt.balanceDueAt
                      ? `due ${formatDhakaDate(opt.balanceDueAt)}`
                      : "Balance due date: to be confirmed"}
                    {!opt.liveCheckoutAllowed ? " — LIVE BLOCKED" : ""})
                  </>
                )}
              </p>
            ))}
          </div>
          {preview.postCutoffOffer && (
            <div className="rounded-lg bg-surface-subtle p-3 space-y-1">
              <p className="font-bold text-primary-900">After early-bird cutoff</p>
              {preview.postCutoffOffer.options.map((opt) => (
                <p key={opt.option} className="text-text-secondary">
                  <span className="font-semibold text-primary-900">
                    {opt.option.replace("_", " ")}:
                  </span>{" "}
                  Pay {formatBdtLabel(opt.payTodayPoisha)} · Total{" "}
                  {formatBdtLabel(opt.totalFeePoisha)}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="pricing-reason" className="block text-sm font-semibold text-primary-900">
          Audit reason for publishing version {cur.versionNumber + 1}
        </label>
        <input
          id="pricing-reason"
          name="changeReason"
          type="text"
          required
          minLength={3}
          maxLength={400}
          placeholder="e.g. Confirmed booking balance deadline for Batch 1"
          className={inputClass}
        />
        <p className="text-xs text-text-secondary">
          Creates an immutable versioned record for future applications. Existing enrolled
          agreements keep their agreed terms.
        </p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#107C6A] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102C3B]"
      >
        <CheckCircle2 className="size-4" aria-hidden="true" />
        <span>{pending ? "Publishing version…" : `Publish pricing v${cur.versionNumber + 1}`}</span>
      </button>

      {workspace.history.length > 0 && (
        <div className="space-y-2 border-t border-border-subtle pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-secondary">
            <History className="size-3.5" aria-hidden="true" />
            <span>Version history ({workspace.history.length})</span>
          </h3>
          <ul className="divide-y divide-border-subtle text-xs">
            {workspace.history.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-semibold text-primary-900">v{item.versionNumber}</span>
                  {item.isCurrent && (
                    <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                      Current
                    </span>
                  )}
                  <span className="ml-2 text-text-secondary">
                    Regular {formatBdtLabel(item.regularFeePoisha)}
                    {item.earlyBirdFeePoisha
                      ? ` · Early-bird ${formatBdtLabel(item.earlyBirdFeePoisha)}`
                      : ""}
                    {item.bookingEnabled && item.bookingAmountPoisha
                      ? ` · Booking ${formatBdtLabel(item.bookingAmountPoisha)}`
                      : ""}
                    {item.installmentsEnabled ? " · Installments ON" : ""}
                  </span>
                </div>
                <span className="text-text-secondary">{item.changeReason ?? "Baseline"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
