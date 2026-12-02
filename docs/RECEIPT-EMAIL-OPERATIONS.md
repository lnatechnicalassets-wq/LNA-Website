# LNA P1 - PDF confirmation attachment and successful checkout download (M33)

Candidate based on supplied source archive `6725fc1c7fbe8f854459a0bce7aa74d257ed2984`. Replaces the earlier **unapplied** M33 receipt-copy-request candidate. If that earlier patch was applied, committed or migrated, stop and reconcile the actual baseline first. Do not apply both patches or edit an applied migration.

## Approved scope

- On verified paid confirmation, the existing confirmation email contains the official PDF, generated from the immutable original payment receipt using the existing staff PDF renderer. It is a single provider email, not a second receipt email. No PDF for free/fully waived registrations, moved collections, or unverified/missing receipts. Live sending excludes test records.
- The existing successful hosted checkout screen displays **Download payment receipt (PDF)** only when the server authorizes a real, positive, confirmed receipt. The PDF is the same official renderer and snapshot; it does not create another collection, receipt or email. The browser that starts the checkout receives an HttpOnly, SameSite=Lax, secure-in-production HMAC grant for that enrollment, expiring after one hour from checkout start. The grant is issued only on new checkout creation, not from callbacks, public reference lookup or retry tokens. A successful checkout returning to that browser can download the PDF while the grant is valid. The database rechecks original collection, confirmed/verified status, matching canonical contact, version and receipt amount. Contact changes, expired/missing browser grants, sandbox records, and copied return URLs alone cannot grant download access. A retry in the same browser can use its original unexpired grant. No public download by application ID alone. If the browser cookie is unavailable/expired or the receipt cannot be authorized, use the confirmation email or existing protected recovery/support flow.
- Paid and free confirmation HTML and plain-text wording use batch instead of cohort. Stored program/batch names, official receipt snapshots and already-frozen messages remain unchanged.
- Existing status checker, protected live receipt UI and recovery email remain unchanged. **No receipt request button, additional template, separate receipt email or new scheduler.** Existing immediate post-checkout dispatch attempt is retained; staff queue is the fallback when deferred, not a guarantee of immediate arrival.
- Existing 80/day, 2400/31-day, recovery 15/day, optional notices 5/day, 2000-ms interval remain unchanged. Confirmation with a PDF costs one email; checkout download costs zero. Keep the existing production encryption and signing keys. Provider-wide usage may include other email activity.
- Raw PDF bound 512 KiB; new attachment-bearing v2 encrypted message envelope (1 MiB plaintext / 1.4 MB envelope). Existing v1 and recovery envelope limits stay unchanged. Frozen provider payload and idempotency key preserve exact retries; older frozen v1 messages and accepted sends remain untouched. Preparation failures retain admission/payment and are surfaced in queue diagnostics. No automatic re-sending of past confirmations. PDFs cannot be revoked after delivery; verify the intended contact before staff-authorized sends.
- Seven historical records with missing receipts remain blocked; financial reconciliation, staff permissions, status redesign and scheduling remain separate milestones. No new dependencies or environment variable names.

## Install and validate (PowerShell)

Use only `LNA-P1-Confirmation-PDF-and-Checkout-Download-Batch.patch` on the clean M32 source snapshot. If the prior confirmation-PDF-and-checkout-download candidate is already applied, use the separate `LNA-P1-Batch-Wording-Only.patch` instead. Review any differences before applying. No production changes during local tests; use isolated DB fixtures and keep local/Preview dispatch disabled.

```powershell
 git status --short
 git rev-parse --short HEAD
 $patch = "$env:USERPROFILE\Downloads\LNA-P1-Confirmation-PDF-and-Checkout-Download-Batch.patch"
 git apply --check $patch
 if ($LASTEXITCODE -ne 0) { throw "Patch check failed" }
 git apply $patch
 if ($LASTEXITCODE -ne 0) { throw "Patch application failed" }
 node --test scripts/email-qa/transport-security.test.mjs
 node --conditions=react-server --test scripts/email-qa/receipt-attachment.test.mjs
 pnpm.cmd typecheck
 pnpm.cmd lint
 pnpm.cmd test
 pnpm.cmd build
```

Run `pnpm.cmd verify` as the full project merge gate; review formatting if needed. The GitHub database workflow is extended to 33 migrations, 32 pgTAP files (32 M33 assertions), historical and M32-to-M33 incremental replay, competing workers and current Auth/AAL2. Run the workflow in an isolated validation branch before hosted migration. Do not approve automatic Production deployment from an unvalidated commit.

## Production rollout (only after gates pass)

1. Coordinate with staff; disable Production operational email dispatch and redeploy the current app. Pause worker activity. Confirm there are no active claims and take an approved database backup/recovery checkpoint; prior backup refusal does not eliminate rollout risk. Use canonical `https://www.lnabd.org` for APP_URL and existing Resend webhook. Ensure Preview/local do not dispatch or write the production queue.
2. Inspect `npx.cmd supabase db push --linked --dry-run`; only the new migration should be outstanding. Apply only after approval, then verify migration history. Deploy matching M33 application while dispatch remains disabled. Do not use the old M32 worker with M33's PDF-bearing encrypted payloads.
3. Verify code/routes and configuration, restore Production live mode only after confirming staff authorization and queue eligibility. Do not bulk send historical messages. Use an authorized controlled paid checkout through the actual supported payment gateway. No real payment is required to run isolated CI; public PDF access intentionally blocks sandbox/test receipts. Keep manual dispatch as fallback if the immediate send is quota/worker-deferred.
4. Confirm the real payment success screen offers Download payment receipt, saves a valid PDF with the correct official number and amount, and does not create/send another email. In a separate browser without the grant, opening the copied success URL must not grant PDF download. Confirm invalid/tampered/expired grants, missing receipts and unpaid/free outcomes fail closed. Test both desktop/mobile. Verify the actual confirmation arrives with one attachment, and PDF bytes match the checkout/staff download for the same snapshot. Verify delivery evidence in the LNA queue. Do not re-send on Unknown. Retain all financial records.
5. If a problem occurs, disable operational dispatch and review a forward fix; do not roll back blindly to the M32 worker after v2 messages exist. No destructive down migration supplied.

## Validation evidence and limits

Batch wording update: isolated execution of the actual confirmation renderer and money formatter passed for paid, free and fee-waived HTML/plain text; 37 transport tests rerun successfully. Full Vitest pending.

Original M33 candidate validation: 37 existing transport-security tests plus two real PDF/attachment encryption tests (39 passed); the PDF tests used a test-only server-only import-marker shim because project dependencies were unavailable. TypeScript transpile syntax checks (not full typecheck); workflow YAML and shell syntax, patch application against a clean copy, and whitespace check. New Vitest and 32 pgTAP assertions are prepared, not executed here. Full typecheck/lint/format/Vitest/build, PostgreSQL migrations, concurrency/Auth, browser and production acceptance remain required. No hosted database changes, live email, payment, deployment, or credentials were used.

Suggested commit after checks: `feat(receipts): attach paid PDF and enable scoped checkout download [PAY-13 EML-01 D27 D41]`.
