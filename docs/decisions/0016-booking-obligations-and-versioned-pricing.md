# 0016. Booking Obligations, Versioned Pricing, and Multi-Collection Admissions

**Status:** Accepted (Approved by Owner on 31 December 2026 on `payment-redesign`)  
**Date:** 31 December 2026  
**Deciders:** Refat (Owner), Engineering Agent  
**Extends:** ADR 0009 (Direct bKash Payment Gateway Integration), ADR 0013 (Staff-Entered Payment Review)  
**Citations:** Red Team Verdict & Final Payment Redesign Specification (31 Dec 2026); `AGENTS.md` Rules R1, R5, R8, R9, R10  

---

## Context

The initial enrollment architecture (`20261110161500_initial_catalog_and_enrollments.sql`, `20261128140000_w4_bkash_safety.sql`, and `20261128180000_w5_core_receipts_partners.sql`) modeled each enrollment as a single flat fee (`enrollments.payable_poisha`), a binary verification state (`payment_status = 'verified'`), and a 1:1 receipt (`payment_receipts` keyed on `enrollment_id`). `confirm_payment()` treated the first validated gateway transaction as 100% tuition settlement and rejected any subsequent payment attempt with `ENROLLMENT_ALREADY_CONFIRMED`.

Introducing **Early-Bird Booking** (`BDT 1,000` upfront toward an agreed `BDT 7,500` course fee with a `BDT 6,500` remaining balance due before a configurable deadline), **time-bounded campaign cutoffs** (`5 January 2027` inclusive `Asia/Dhaka`, switching to `BDT 12,500` on `6 January 2027 00:00:00+06:00`), **later balance collection via Application Status recovery**, and **admin-configured (disabled-by-default) installment plans** would cause severe financial corruption if layered onto single-payment fields without explicit obligation accounting, versioned pricing snapshots, and multi-collection receipts.

---

## Decision

### 1. Versioned Batch Pricing & Offer Configuration (`public.batch_pricing_versions`)
1. Every batch may have immutable versioned commercial configurations in `public.batch_pricing_versions`:
   - `id` (UUID), `batch_id`, `version_number` (monotonically increasing per batch), `is_current` (boolean; partial unique index enforcing at most one current version per batch)
   - `regular_fee_poisha` (integer `bigint` >= 0)
   - `early_bird_fee_poisha` (`bigint` nullable)
   - `early_bird_starts_at`, `early_bird_ends_at` (`timestamptz` nullable, compared cleanly against UTC using timezone-qualified ISO timestamps such as `2027-01-05T23:59:59.999+06:00` or `2027-01-06T00:00:00+06:00`)
   - `booking_enabled` (boolean default `false`), `booking_amount_poisha` (`bigint` nullable), `balance_due_at` (`timestamptz` nullable)
   - `full_payment_enabled` (boolean default `true`)
   - `installments_enabled` (boolean default `false`), `installment_plan` (`jsonb` nullable)
   - `published_by`, `change_reason`, `created_at`
2. Updating batch pricing or payment terms inserts a new version row (`is_current = true`), archives the previous version (`is_current = false`), updates `batches.fee_poisha` / `batches.discount_fee_poisha` for backward-compatible display, and records an immutable audit event. **Existing `enrollment_financial_agreements` never change retroactively when an administrator edits pricing.**
3. **Mandatory Booking Deadline Safeguard (Owner-Approved Policy):** Paid booking (`booking_enabled = true` and `booking_amount_poisha > 0`) cannot be activated for live public checkout (`accept_applications = true` / live booking) unless `balance_due_at IS NOT NULL`. Draft/preview admin states without `balance_due_at` explicitly surface `"Balance due date: to be confirmed"` and block live booking submission until a deadline is confirmed and published.

### 2. Financial Agreements & Obligation Tracking (`public.enrollment_financial_agreements`)
1. Distinguish **Application lifecycle (`enrollments.status`)**, **Financial settlement (`enrollment_financial_agreements.financial_status`)**, and **Seat occupancy (`count_batch_active_seats`)**:
   - `financial_status` values: `not_required`, `awaiting_payment`, `payment_initiated`, `pending_verification`, `payment_failed`, `payment_cancelled`, `booking_confirmed`, `partially_paid`, `fully_paid`, `balance_overdue`, `review_hold`, `adjusted`.
2. Each enrollment holds a financial agreement snapshot capturing:
   - `pricing_version_id`, `payment_option` (`free`, `booking`, `full_payment`, `installment`), `pricing_tier` (`free`, `early_bird`, `regular`, `standard`)
   - `agreed_total_fee_poisha`, `initial_payable_poisha`, `verified_paid_poisha`, `outstanding_poisha` (enforced via `CHECK`: `verified_paid_poisha >= 0`, `outstanding_poisha >= 0`, `verified_paid_poisha + outstanding_poisha <= agreed_total_fee_poisha` after accounting for authorized waivers/adjustments)
   - `balance_due_at`, `installment_schedule` (`jsonb`), `agreement_snapshot` (`jsonb`), `agreed_at`
3. Pending, cancelled, or failed `payment_attempts` **never** increment `verified_paid_poisha` or reduce `outstanding_poisha`.
4. All monetary arithmetic remains strict integer poisha (`bigint`) per Rule R5.

### 3. Multi-Collection Ledger & Backward-Compatible Receipts (`public.payment_collections`)
1. Preserve `public.payment_receipts` (`enrollment_id` PK) for backward compatibility with historical records and M33 single-receipt readers/workers, while introducing `public.payment_collections`:
   - Records every verified monetary collection (`booking`, `full_payment`, `balance_settlement`, `installment`, `staff_manual`) linked to `enrollment_id`, `agreement_id`, `payment_attempt_id`, `collected_poisha`, `trx_id`, `receipt_number` (`LNA-R-...-01`, `LNA-R-...-02`, ...), `receipt_snapshot` (`jsonb`), `issued_at`.
   - `receipt_snapshot` explicitly includes `collection_kind`, `collected_poisha`, `agreed_total_fee_poisha`, `total_paid_poisha`, `outstanding_poisha`, and `balance_due_at` so booking receipts clearly separate the BDT 1,000 received from the BDT 6,500 remaining balance.
2. Backfill historical confirmed/verified paid enrollments lazily or via migration-safe read projections without inventing missing receipts (`PAY-13` / Section 20). Zero historical waivers are converted into installment records.

### 4. Offer Cutoff & Re-Quoting Policy (Owner-Approved)
1. **In-flight transactions:** If a `payment_attempt` was initiated while the early-bird quote was active (`created_at < early_bird_ends_at`), server-side callback verification and background reconciliation honor the attempt's locked `amount_poisha` (`100000` or `750000`), lock in the `750000` agreed total upon verification, and never retroactively overcharge.
2. **New retries/checkouts after cutoff:** Any new retry or checkout attempt requested at or after `early_bird_ends_at` (when no verified booking or full payment exists) re-validates the server quote; if the early-bird window has expired, the server rejects stale-quote creation (`QUOTE_EXPIRED` / `FEE_CHANGED`) and returns the authoritative regular quote (`1250000` poisha / BDT 12,500) for explicit student acceptance before launching bKash.
3. **Locked booking commitments:** Once a `booking` payment attempt is server-verified (`booking_confirmed`), the student's `agreed_total_fee_poisha` remains permanently locked at `750000` poisha (`BDT 7,500`), and `outstanding_poisha` (`650000` poisha / `BDT 6,500`) remains payable even after `early_bird_ends_at` passes.

### 5. Balance Collection via Application Status Recovery
1. Email-possession recovery on `/status` (`redeem_application_recovery_with_receipts`) returns each recovered admission's financial ledger summary (agreed total, verified paid, outstanding balance, `balance_due_at`, collection history, receipt grants) and, when `outstanding_poisha > 0` and the admission is eligible (`booking_confirmed` / `partially_paid` / `balance_overdue` with no unresolved attempt), mints a short-lived HMAC-SHA256 `balancePaymentToken`.
2. `POST /api/status/pay-balance` verifies the scoped `balancePaymentToken`, locks `enrollment_financial_agreements` and `enrollments`, blocks if any attempt is `initiated`, `pending`, or `review_hold` (or if `outstanding_poisha <= 0`), creates a `balance` `payment_attempt` for the exact `outstanding_poisha`, and starts bKash checkout.
3. Closing the browser after paying never forces re-payment: recovery surfaces unresolved/pending attempts and triggers safe `queryPaymentStatus` reconciliation on demand.

### 6. Disabled-by-Default Installment Safeguards
1. `installments_enabled` defaults to `false` across all batches and cannot be invoked publicly while disabled; direct API calls requesting `paymentOption: "installment"` on an ineligible batch return `400/403 INSTALLMENTS_DISABLED`.
2. If an admin configures and enables installments for a batch (validating positive schedule amounts summing cleanly to the option total without overlapping booking obligations) and later disables them for new students, previously accepted `installment` agreements remain payable in `/status`.

### 7. Simplified Three-Step Customer Flow (`/enroll`)
1. Replace the legacy multi-step program/batch/details/review stepper with three unified steps inside [enrollment-view.tsx](file:///D:/.internship/LNA/Website%20Development/src/app/enroll/enrollment-view.tsx):
   - **Step 01 (`Choose option`):** Combined course & intake selector (`Change intake` when multiple eligible intakes exist), Early-Bird Booking vs. Full Payment admission passes (and post-cutoff regular fee), program summary + 5 real mentor cards.
   - **Step 02 (`Your details`):** Form fields (Full name, Email, WhatsApp/Phone, Program questions), dynamic financial summary panel, official bKash badge, explicit policy checkbox, and direct action `Continue to bKash · BDT ...` (no redundant review step).
   - **Step 03 (`Payment`):** Authoritative bKash handover, pending verification / retry / reconciliation recovery, booking confirmation (clearly displaying remaining balance), and full-payment confirmation with multi-collection receipt download.

---

## Consequences

- **Positive:** Prevents BDT 1,000 bookings from falsely triggering fully paid status; preserves locked BDT 7,500 early-bird agreements when list prices change; supports safe BDT 6,500 balance recovery without duplicate applications; preserves every historical record and bKash safety invariant (ADR 0009).
- **Operational Requirement:** Requires a forward SQL migration + pgTAP test suite updating `confirm_payment()`, `start_checked_public_enrollment()`, `retry_enrollment_payment()`, recovery RPCs, and `.github/workflows/database-tests.yml` test/migration counts before production rollout.
