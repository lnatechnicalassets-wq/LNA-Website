# Operational email integration - validation candidate

> **Current amendment (M33 candidate):** The owner has approved PDF attachments in new paid confirmations alongside the existing protected live receipt, plus a private PDF download on the successful paid checkout screen. The existing recovery UI is unchanged; no receipt-copy email feature. The original M32 notes below are historical where they describe live-only receipts, migration counts or unactivated production. M32 was owner-reported operational; M33 is not yet validated or deployed. Recurring scheduling remains deferred, and existing post-checkout dispatch attempts are retained. See `docs/RECEIPT-EMAIL-OPERATIONS.md` for current implementation and rollout.

## Status and authority

Date: 29 November 2026. This is implementation code for isolated validation, not an activated production email system.

Basis: supplied source `24843e5`, subsequent public-preloader patches, linked-admission M31 patch, and the corrected CI workflow supplied through `4c04f25`. The working source was reconstructed from those files; remote branch HEAD was not freshly fetched. Do not assume this patch includes unrelated newer remote changes.

Controlling requirements: Rev3.0 EML-01 through EML-04, the movement/cancellation and contact-revocation part of EML-06, D23, D28, D36, D38, D58, D59 and the scheduler portion of D77. Later owner direction replaces PDF **email attachments** with branded live receipts. The original planning package's PAY-13/C-16/D41 PDF language is historical, not a claim that the plan already required live receipts. Existing staff PDF download is retained for compatibility; receipt correction/version management remains a separate financial requirement.

The visual audit remains paused at Checkpoint 02. No visual redesign, real email, provider purchase, hosted database migration, DNS change or deployment is authorized by this candidate.

## Implemented code

- M32 adds prioritized outbox processing, immutable encrypted message snapshots, attempt history, a persistent worker lease, provider evidence and recipient suppression.
- Admission confirmations are highest priority, recovery links next, selected admission notices last. W6 batch broadcasts are not implemented.
- A fresh provider attempt requires an eligible contact/admission, verified local send budgets, an available global lease and message-specific claim, plus a last pre-send contact check.
- One bounded worker handles up to eight records. It stops starting new work after 40 seconds; a provider request times out after 12 seconds. Scheduler/queue routes allow 60 seconds. Confirm actual host support before activation.
- Definite rate-limit rejection (HTTP 429) uses bounded backoff. Ambiguous network/timeout/5xx/408/409 or malformed acceptance is Unknown, not a failed message to resend automatically. Claims abandoned by a crashed worker expire to Unknown.
- A rendered message is encrypted with AES-256-GCM and bound to its outbox ID. Its first provider payload and idempotency key remain unchanged across eligible retries. Ordinary frozen messages expire before the provider's 24-hour idempotency retention; a later authorized resend creates a new intent with a new key and preserved lineage.
- A staff review note alone does not change Unknown to Sent. Authorizing a new send requires a warning acknowledgement, reason, current revision and server/database authorization. The original remains in history. Late original acceptance stops an unstarted replacement; an already started replacement cannot be retroactively unsent.
- Signed Resend events distinguish Accepted, Delivered, Delayed, Failed, Bounced, Complained and Suppressed. Duplicate event IDs are durable/idempotent. A late Sent event cannot overwrite stronger delivery evidence. No email outcome cancels a seat or changes a collection.
- Recovery sends now enter the durable queue rather than call Resend directly. Tokens are hashed for redemption and encrypted for transport. Canonical contact/version checks, generic acknowledgements, shared cooldowns and one-use access remain. Recovery lifetime starts at claim, not while queued; the user must request a new link when expired.
- Move notices default On in the transfer form. Cancellation notices default Off. They queue atomically with the admission operation. Active sending claims cause a short, explicit busy result; unsent confirmations and stale notices are reconciled; Unknown does not permanently lock an admission.
- Contact edits revoke stale grants and supersede/readdress eligible unsent messages without rewriting accepted messages or original payment receipts.

## Staff and public routes

| Route | Purpose |
|---|---|
| `/admin/enrollments/emails` | Admissions email queue, filters, recent attempts, review notes, controlled send/retry/resend |
| `/admin/enrollments/attention` | Link to email exceptions within Admissions |
| `/api/cron/confirmation-emails` | Existing authenticated endpoint now handles all supported queued templates |
| `/api/webhooks/resend` | Signed raw-body provider events; no browser or unauthenticated event injection |
| `/status` | Existing application recovery journey; eligible recovered records expose View live receipt |
| `/api/receipts/access` | Same-origin, rate-limited POST requiring a purpose-bound, expiring proof; no public GET lookup |

Receipt access follows: confirmation link -> `/status` -> verify the registered email using a one-time recovery link -> eligible original receipt. A public application reference alone is insufficient. Receipt proofs are returned after redemption and kept in client memory, not query strings or local storage. Every read checks current canonical contact versions. Originals remain tied to the original collection across moves/cancellations. Free/full-waiver admissions do not acquire a positive-collection receipt. The view uses integer-poisha values, original issuance data and official branding; it does not create a new receipt, refund, invoice or collection.

## Server-only configuration

Keep `EMAIL_DISPATCH_MODE=disabled` during validation. No real keys belong in a patch, chat, browser bundle or committed environment file.

| Variable | Requirement |
|---|---|
| `EMAIL_DISPATCH_MODE` | `disabled` for rollout; `mock` for isolated non-production checks; `live` only after gates pass |
| `APP_URL` | Correct public HTTPS origin for production; required for secure recovery links |
| `APP_SECRET` | Existing strong server-only signing secret; never replace casually |
| `RESEND_API_KEY` | Existing sending credential with appropriate scope |
| `RESEND_FROM_EMAIL` | Verified sender; existing default is `admissions@mail.lnabd.org`, not proof of DNS verification |
| `RESEND_WEBHOOK_SECRET` | Signing secret for the exact configured webhook endpoint, `whsec_...` |
| `EMAIL_PAYLOAD_ENCRYPTION_KEY` | New independent 32-byte cryptographic key encoded as base64 |
| `EMAIL_PROVIDER_LIMITS_VERIFIED` | `true` only after checking the actual account, sender and deployment constraints |
| `EMAIL_DAILY_SEND_LIMIT` | Positive local cap on rolling 24-hour live claims; not assumed from a pricing tier |
| `EMAIL_MONTHLY_SEND_LIMIT` | Local rolling 31-day cap, at least the daily cap |
| `EMAIL_RECOVERY_DAILY_LIMIT` | Positive allowance for recovery; zero safely prevents recovery dispatch |
| `EMAIL_NOTICE_DAILY_LIMIT` | Allowance for optional notices; zero defers these messages |
| `EMAIL_MIN_SEND_INTERVAL_MS` | At least 1000; at most 60000. Select for the verified provider allowance |
| `CRON_SECRET` | Existing strong secret for the worker endpoint's bearer authentication |

Recovery plus notice daily allowances must be strictly lower than the total daily cap, reserving capacity for confirmations. Limits conservatively count claims, including failures, and legacy attempted records; they are NOT an API-reported provider balance or calendar-month reset.

**Account-wide qualification:** the existing public contact form still sends separately through Resend and is not moved into this enrollment-bound queue. Reserve capacity for that traffic and any other account senders when configuring these caps. The candidate does not claim to impose a global provider-account budget. Provider quota rejection remains a safe deferred/retryable state.

Generate the encryption key locally, then put it directly into secure deployment configuration:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Do not share the output in chat. Back up this key securely: existing queued snapshots cannot decrypt after arbitrary rotation. Rotation, recovery, retention and suppression-removal procedures require operational ownership; no automatic data purge or suppression bypass is included.

## Provider and scheduler activation (not performed)

1. Confirm the sender/subdomain is verified in Resend and the chosen host supports this application and authenticated scheduled work. Preserve existing inbound MX/mailbox routing. This patch makes no DNS changes.
2. Configure the HTTPS webhook for: `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.failed`, `email.bounced`, `email.complained`, `email.suppressed`. Store its signing secret server-side. Verify supported events in the actual account.
3. Use exactly one intended scheduler for the existing worker endpoint, sending `Authorization: Bearer <CRON_SECRET>`. A proposed one-minute cadence must be supported by the approved host; no scheduler is provisioned here. Do not claim recovery email is operational before a scheduler runs independently of portal visits.
4. Confirm the real account limits and choose conservative local caps accounting for all other senders. Enable live dispatch only after the migration, application, signatures and controlled delivery gates pass.
5. Send only to explicitly authorized test recipients. Check Accepted vs Delivered, provider event association, inbox/spam rendering, one-use recovery and private receipt access. No real user send or payment is needed for code validation.

Primary documentation checked during implementation:
- https://resend.com/docs/webhooks/verify-webhooks-requests
- https://resend.com/docs/dashboard/emails/idempotency-keys
- https://docs.svix.com/receiving/verifying-payloads/how-manual

## Apply and validate safely

No dependency or lockfile change is required. Use the project's pinned Node/pnpm toolchain. The final patch has one M32 migration; do not apply the older transfer-safety candidate.

```powershell
$patch = Join-Path $env:USERPROFILE 'Downloads\LNA-Operational-Email-System.patch'
git apply --check $patch
if ($LASTEXITCODE -ne 0) { throw 'Patch baseline differs. Stop; do not force-apply.' }
git apply $patch
if ($LASTEXITCODE -ne 0) { throw 'Patch application failed.' }
git diff --check
git status --short
```

Set the process to disabled dispatch for local checks; do not modify a production environment:

```powershell
$env:EMAIL_DISPATCH_MODE = 'disabled'
node --test scripts/email-qa/transport-security.test.mjs
if ($LASTEXITCODE -ne 0) { throw 'Transport-security tests failed.' }
pnpm.cmd typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript failed.' }
pnpm.cmd lint
if ($LASTEXITCODE -ne 0) { throw 'Lint failed.' }
pnpm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Application tests failed.' }
pnpm.cmd build
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
```

The updated isolated GitHub Actions job replays 32 migrations, runs 31 pgTAP files, retains historical incremental upgrade tests, applies M32 after M31, and runs current authentication tests only after M32. It also runs all application tests and a two-session email-claim lock test on local PostgreSQL. The concurrency script refuses to run outside GitHub Actions or against a non-loopback database.

If Docker/Supabase is already available, database checks can run only against a disposable local development instance. The user previously had no Docker installed; CI remains the intended database verification path. Do not run `supabase db push`, reset a hosted database, or add hosted credentials to the isolated workflow.

Commit only this patch's reviewed files after local checks. Suggested message:

```text
feat(email): add durable operational queue and protected live receipts [EML-01 EML-03 EML-04]
```

A CI push must not simultaneously deploy this schema-dependent application to a hosted database still on M31. Use an isolated validation deployment/branch, or disable automatic app deployment for the validation push. This patch does not alter hosting settings or authorize that action.

## Coordinated release order and rollback boundary

Keep live dispatch and old workers disabled first. Validate in isolated CI, then obtain the normal hosted rollout authorization. Deploy M32 and the matching application as a coordinated schema/app change; never allow the M32 application to query a hosted M31 schema. Old live confirmation workers deliberately fail closed after M32, but old direct recovery code must also be stopped during cutover. Verify provider keys, domain, scheduler and webhook before enabling live mode.

If rollout fails, disable dispatch and scheduler. Do not blindly roll back only the app: older recovery code bypasses the new queue. Retain email/admission/payment evidence and use a reviewed compatible recovery deployment or forward fix. No destructive down migration is supplied.

## Acceptance evidence and remaining gates

Executed here: 37 dependency-free transport-security tests, changed-TypeScript transpilation syntax checks, YAML and embedded Bash syntax validation, isolated concurrency-script shell syntax, and patch compatibility checks described in the separately supplied validation report.

Prepared, not executed here: full project TypeScript, ESLint, Vitest, Next build, 89 new pgTAP assertions, real competing-worker DB test, historical upgrades through M32, current Auth integration and browser acceptance. Existing 486 application / 688 database passes from earlier owner logs refer to the earlier source, NOT this new candidate.

Before release verify: authenticated/stale/disabled actor actions; rejected unsigned webhooks; duplicated/out-of-order provider events; rate-limit backoff and Unknown; concurrent workers; queue with no portal visit; recipient corrections while queued/claimed; moved/cancelled financial identity; expired/replayed receipt and recovery grants; free and full-waiver messages; keyboard/mobile staff controls and public receipt rendering; missing secrets and provider outages; actual delivery to approved addresses; timing/capacity on the chosen host.

This candidate does not complete W6 broadcasts, backup/restore operations, receipt correction/version UI, broad Transactions/reporting, or the full Rev3.0 release. These remain separately tracked. Do not mark email acceptance or production delivery complete from patch creation alone.
