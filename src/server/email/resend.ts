import "server-only";
import { after } from "next/server";
import { z } from "zod";
import { getOrganizationConfig } from "@/lib/content/organization";
import { getEmailDispatchPolicy } from "./policy";
import { receiptFilename, receiptSchema, renderPaymentReceipt, type Receipt } from "./receipt";
import {
  classifyEmailResponse,
  openEmailPayload,
  sealEmailPayload,
  type EmailTransportOutcome,
} from "./transport-security.mjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatPoishaToBDT } from "@/lib/money";
import { parseCurrentServerEnv } from "@/server/env";
import {
  createSupabaseAdminClient,
  hasConfiguredSupabaseServerEnv,
} from "@/server/supabase/clients";

export interface ConfirmationEmailPayload {
  public_ref: string;
  full_name: string;
  course_title: string;
  batch_name: string;
  venue: string;
  start_date: string;
  payable_poisha: number | string;
  collected_poisha?: number | string;
  agreed_total_fee_poisha?: number | string;
  outstanding_poisha?: number | string;
  balance_due_at?: string | null;
  collection_kind?: string;
  payment_method: "bkash" | "free" | "bank_transfer" | "cash" | "full_fee_waiver";
}

export interface EmailOutboxDispatchResult {
  sent: boolean;
  alreadySent?: boolean;
  skipped?: boolean;
  mode: "disabled" | "mock" | "live";
  providerMessageId?: string | null;
  error?: string;
  unknown?: boolean;
}

export interface OutboxEmailSender {
  send(args: {
    from: string;
    to: string[];
    subject: string;
    html: string;
    text: string;
    idempotencyKey: string;
    tags?: { name: string; value: string }[];
    attachments?: { filename: string; content: string }[];
  }): Promise<{ id?: string; error?: string; retryable?: boolean }>;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Renders transactional HTML + plain-text body; verified receipt details are confined to the attachment.
 */
export function renderConfirmationEmailContent(
  template: string,
  payload: ConfirmationEmailPayload,
  appUrl: string,
  hasPdf = false
): { subject: string; html: string; text: string } {
  const poisha = BigInt(payload.collected_poisha ?? payload.payable_poisha ?? 0);
  const agreedTotalPoisha = BigInt(payload.agreed_total_fee_poisha ?? poisha);
  const outstandingPoisha = BigInt(payload.outstanding_poisha ?? 0);
  const waived = payload.payment_method === "full_fee_waiver";
  const feeDisplay = waived
    ? "Full fee waiver (BDT 0.00 collected)"
    : poisha === 0n
      ? "Free Registration"
      : formatPoishaToBDT(poisha).replace("৳", "BDT ");
  const statusUrl = `${appUrl.replace(/\/+$/, "")}/status?ref=${encodeURIComponent(payload.public_ref)}`;
  const isFree = template === "enrollment_confirmed_free" || poisha === 0n;
  const isBooking = template === "booking_confirmed_paid";
  const isBalance = template === "balance_settled_paid";

  const subject = isFree
    ? `Registration Confirmed: ${payload.course_title} (${payload.public_ref})`
    : isBooking
      ? `Seat Booking Confirmed: ${payload.course_title} (${payload.public_ref})`
      : isBalance
        ? `Tuition Balance Settled: ${payload.course_title} (${payload.public_ref})`
        : `Enrollment Confirmed: ${payload.course_title} (${payload.public_ref})`;

  const heading = isFree
    ? "Registration Confirmed"
    : isBooking
      ? "Booking Confirmed"
      : isBalance
        ? "Balance Settled"
        : "Enrollment Confirmed";

  const introLine = waived
    ? "Your enrollment with an approved full fee waiver is confirmed."
    : isFree
      ? "Your place in the selected Lead Nation Academy batch is confirmed."
      : isBooking
        ? `Your booking payment has been verified and your seat is confirmed. Remaining tuition balance: ${formatPoishaToBDT(outstandingPoisha).replace("৳", "BDT ")}.`
        : isBalance
          ? "Your remaining tuition balance has been verified. Your course fee is now fully paid."
          : "Your payment has been verified and your seat in the batch is confirmed.";

  const balanceLines =
    isBooking || isBalance
      ? [
          `Agreed Total Fee: ${formatPoishaToBDT(agreedTotalPoisha).replace("৳", "BDT ")}`,
          `Remaining Balance Due: ${formatPoishaToBDT(outstandingPoisha).replace("৳", "BDT ")}`,
        ]
      : [];

  const text = [
    `Dear ${payload.full_name},`,
    "",
    introLine,
    "",
    `LNA Application ID: ${payload.public_ref}`,
    `Program: ${payload.course_title}`,
    `Batch: ${payload.batch_name}`,
    `Start Date: ${payload.start_date}`,
    `Venue: ${payload.venue}`,
    `Fee Paid: ${feeDisplay}`,
    ...balanceLines,
    "",
    `Check your status anytime at: ${statusUrl}`,
    ...(hasPdf && !isFree
      ? ["Your official payment receipt is attached as a PDF. Keep it private."]
      : []),
    ...(isFree
      ? []
      : [
          "Your branded live receipt is available after secure email verification on that page. No public application reference alone grants receipt access.",
        ]),
    "",
    `Lead Nation Academy Admissions`,
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #172E35; line-height: 1.6; max-width: 600px; margin: 0 auto;">
      <div style="border-bottom: 2px solid #C5E2E5; padding-bottom: 12px; margin-bottom: 20px;">
        <img src="${escapeHtml(new URL("/images/brand/logo.png", appUrl).toString())}" alt="Lead Nation Academy" width="120" style="display:block;max-width:120px;height:auto;margin-bottom:12px;" />
        <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #086477; font-weight: 700; margin: 0 0 4px 0;">Lead Nation Academy</p>
        <h1 style="font-size: 22px; color: #172E35; margin: 0;">${heading}</h1>
      </div>
      <p>Dear ${escapeHtml(payload.full_name)},</p>
      <p>${escapeHtml(introLine)}</p>
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0; background: #F6FAFA; border: 1px solid #C5E2E5; border-radius: 8px;">
        <tbody>
          <tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">LNA Application ID</td><td style="padding: 10px 14px; font-family: monospace; font-weight: 700; color: #086477;">${escapeHtml(payload.public_ref)}</td></tr>
          <tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">Program</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(payload.course_title)}</td></tr>
          <tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">Batch</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(payload.batch_name)}</td></tr>
          <tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">Start Date</td><td style="padding: 10px 14px;">${escapeHtml(payload.start_date)}</td></tr>
          <tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">Venue</td><td style="padding: 10px 14px;">${escapeHtml(payload.venue)}</td></tr>
          <tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">Amount Paid</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(feeDisplay)}</td></tr>
          ${
            isBooking || isBalance
              ? `<tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">Agreed Total Fee</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(formatPoishaToBDT(agreedTotalPoisha).replace("৳", "BDT "))}</td></tr>
                 <tr><td style="padding: 10px 14px; color: #526E77; font-size: 13px;">Remaining Balance</td><td style="padding: 10px 14px; font-weight: 600;">${escapeHtml(formatPoishaToBDT(outstandingPoisha).replace("৳", "BDT "))}</td></tr>`
              : ""
          }
        </tbody>
      </table>
      <p style="margin-top: 20px;">
        <a href="${escapeHtml(statusUrl)}" style="display: inline-block; background: #086477; color: #ffffff; text-decoration: none; font-weight: 600; padding: 10px 18px; border-radius: 8px;">Check application status</a>
      </p>
      ${hasPdf && !isFree ? "<p>Your official payment receipt is attached as a PDF. Keep it private.</p>" : ""}
      ${isFree ? "" : `<p>Your branded live receipt is available through the secure application-status link above. Verify your registered email to view it.</p>`}
      <p style="font-size: 12px; color: #526E77; margin-top: 24px;">Keep your LNA Application ID to verify your enrollment status anytime at lnabd.org/status.</p>
    </div>
  `;

  return { subject, html, text };
}

const MAX_RECEIPT_PDF_BYTES = 512 * 1024;
const attachmentSchema = z.object({
  filename: z
    .string()
    .max(160)
    .regex(/^LNA-R-[A-Z0-9-]+\.pdf$/),
  content: z
    .string()
    .min(8)
    .max(Math.ceil(MAX_RECEIPT_PDF_BYTES / 3) * 4)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/)
    .refine((value) => {
      const pdf = Buffer.from(value, "base64");
      return (
        pdf.length <= MAX_RECEIPT_PDF_BYTES &&
        pdf.toString("base64") === value &&
        pdf.subarray(0, 5).toString("ascii") === "%PDF-"
      );
    }),
});
const messageSchema = z.object({
  from: z
    .string()
    .min(1)
    .max(300)
    .regex(/^[^\r\n\0]+$/),
  to: z.array(z.string().email().max(160)).length(1),
  subject: z
    .string()
    .min(1)
    .max(250)
    .regex(/^[^\r\n\0]+$/),
  html: z.string().min(1).max(200000),
  text: z.string().min(1).max(100000),
  tags: z.array(z.object({ name: z.string(), value: z.string() })).max(5),
  attachments: z.array(attachmentSchema).length(1).optional(),
});
const outboxSchema = z.object({
  id: z.string().min(1),
  template: z.string(),
  recipient_email: z.string().email(),
  idempotency_key: z.string().min(1).max(256),
  dispatch_token: z.string().min(1),
  payload: z.record(z.unknown()),
  message_ciphertext: z.string().nullish(),
  private_payload: z.string().nullish(),
  message_expires_at: z.string().nullish(),
});
const confirmationSchema = z.object({
  public_ref: z.string(),
  full_name: z.string(),
  course_title: z.string(),
  batch_name: z.string(),
  venue: z.string(),
  start_date: z.string(),
  payable_poisha: z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]),
  collected_poisha: z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]).optional(),
  agreed_total_fee_poisha: z
    .union([z.string().regex(/^\d+$/), z.number().int().nonnegative()])
    .optional(),
  outstanding_poisha: z
    .union([z.string().regex(/^\d+$/), z.number().int().nonnegative()])
    .optional(),
  balance_due_at: z.string().nullish(),
  collection_kind: z.string().optional(),
  payment_method: z.enum(["bkash", "free", "bank_transfer", "cash", "full_fee_waiver"]),
});

function isPaidConfirmationTemplate(template: string): boolean {
  return (
    template === "enrollment_confirmed_paid" ||
    template === "booking_confirmed_paid" ||
    template === "balance_settled_paid"
  );
}

function renderQueuedMessage(
  outbox: z.infer<typeof outboxSchema>,
  appUrl: string,
  key: string,
  receipt?: Receipt
) {
  if (
    outbox.template.startsWith("enrollment_confirmed_") ||
    outbox.template === "booking_confirmed_paid" ||
    outbox.template === "balance_settled_paid"
  ) {
    return renderConfirmationEmailContent(
      outbox.template,
      confirmationSchema.parse(outbox.payload),
      appUrl,
      Boolean(receipt)
    );
  }
  const organization = getOrganizationConfig();
  const logo = new URL("/images/brand/logo.png", appUrl).toString();
  let subject: string;
  let lines: string[];
  const url = new URL("/status", appUrl);
  if (outbox.template === "application_recovery") {
    const secret = z
      .object({ token: z.string().regex(/^[a-f0-9]{64}$/) })
      .parse(openEmailPayload(outbox.private_payload ?? "", key, `recovery:${outbox.id}`));
    url.hash = `recovery=${secret.token}`;
    subject = `Find your ${organization.name} application`;
    lines = [
      "Use this one-time link within 20 minutes to check your application status and access an eligible live receipt.",
      "If you did not request this email, ignore it. Do not share the link.",
    ];
  } else {
    const notice = z
      .object({
        public_ref: z.string(),
        full_name: z.string(),
        course_title: z.string(),
        batch_name: z.string(),
      })
      .parse(outbox.payload);
    url.searchParams.set("ref", notice.public_ref);
    if (outbox.template === "admission_moved") {
      subject = `Admission moved: ${notice.course_title} (${notice.public_ref})`;
      lines = [
        `Dear ${notice.full_name},`,
        `Your admission has moved to ${notice.batch_name}.`,
        `Application reference: ${notice.public_ref}.`,
        "Your original payment and receipt history is preserved. This notice does not request another payment.",
      ];
    } else if (outbox.template === "admission_cancelled") {
      subject = `Admission cancelled: ${notice.course_title} (${notice.public_ref})`;
      lines = [
        `Dear ${notice.full_name},`,
        `Your admission to ${notice.batch_name} has been cancelled.`,
        "Your admission and financial history is retained. Contact Admissions about any applicable cancellation or refund policy; this notice does not record a refund.",
      ];
    } else {
      throw new Error("EMAIL_TEMPLATE_UNSUPPORTED");
    }
  }
  const text = [
    ...lines,
    "",
    url.toString(),
    "",
    `${organization.name} Admissions`,
    organization.email,
  ].join("\n\n");
  const html = `<div style="max-width:600px;margin:auto;font-family:Arial,sans-serif;line-height:1.6;color:#172E35">
    <img src="${escapeHtml(logo)}" alt="${escapeHtml(organization.name)}" width="120" style="height:auto;max-width:120px" />
    <h1 style="font-size:22px">${escapeHtml(subject)}</h1>
    ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
    <p><a href="${escapeHtml(url.toString())}" style="color:#086477;font-weight:bold">Open secure application status</a></p>
    <p>${escapeHtml(organization.name)} Admissions<br/>${escapeHtml(organization.email)}</p></div>`;
  return { subject, html, text };
}

/** Claim, freeze one message, send once, and retain uncertain outcomes for review. */
export async function dispatchEmailOutboxById(
  outboxId: string,
  options?: { senderOverride?: OutboxEmailSender; adminOverride?: SupabaseClient }
): Promise<EmailOutboxDispatchResult> {
  const env = parseCurrentServerEnv();
  const mode = env.EMAIL_DISPATCH_MODE;
  if (mode === "disabled" || (mode === "mock" && env.NODE_ENV === "production"))
    return { sent: false, skipped: true, mode };
  if (!options?.adminOverride && !hasConfiguredSupabaseServerEnv())
    return { sent: false, skipped: true, mode, error: "SUPABASE_NOT_CONFIGURED" };
  const policy = getEmailDispatchPolicy(env);
  if (!policy.ready)
    return { sent: false, skipped: true, mode, error: "EMAIL_CONFIGURATION_REQUIRED" };
  const admin = options?.adminOverride ?? createSupabaseAdminClient();
  const { data: rawClaim, error: claimError } = await admin.rpc("claim_operational_email", {
    p_id: outboxId,
    p_live: mode === "live",
    p_daily: policy.daily,
    p_monthly: policy.monthly,
    p_recovery_daily: policy.recoveryDaily,
    p_notice_daily: policy.noticeDaily,
    p_interval_ms: policy.intervalMs,
  });
  const claim = z
    .object({
      status: z.string(),
      provider_message_id: z.string().nullish(),
      outbox: z.unknown().optional(),
    })
    .safeParse(rawClaim);
  if (claimError || !claim.success) return { sent: false, mode, error: "EMAIL_CLAIM_FAILED" };
  if (claim.data.status === "sent")
    return {
      sent: true,
      alreadySent: true,
      mode,
      providerMessageId: claim.data.provider_message_id,
    };
  if (claim.data.status !== "claimed")
    return { sent: false, skipped: true, mode, error: claim.data.status.toUpperCase() };
  const parsed = outboxSchema.safeParse(claim.data.outbox);
  if (!parsed.success) return { sent: false, mode, error: "EMAIL_CLAIM_INVALID" }; // lease expires to unknown, never replayed
  const outbox = parsed.data;
  let requestStarted = false;
  let outcome: EmailTransportOutcome = {
    outcome: "failed",
    retryable: false,
    providerMessageId: null,
    error: "EMAIL_PREPARATION_FAILED",
  };
  try {
    let encrypted = outbox.message_ciphertext;
    if (!encrypted) {
      let receipt: Receipt | undefined;
      let attachments: z.infer<typeof attachmentSchema>[] | undefined;
      if (isPaidConfirmationTemplate(outbox.template)) {
        const result = await admin.rpc("read_operational_email_receipt", {
          p_id: outbox.id,
          p_token: outbox.dispatch_token,
        });
        const parsedReceipt = receiptSchema.safeParse(result.data);
        if (
          result.error ||
          !parsedReceipt.success ||
          (mode === "live" && parsedReceipt.data.is_test)
        )
          throw new Error("EMAIL_RECEIPT_UNAVAILABLE");
        receipt = parsedReceipt.data;
        const confirmation = confirmationSchema.parse(outbox.payload);
        const expectedCollected = confirmation.collected_poisha ?? confirmation.payable_poisha;
        if (
          receipt.public_ref !== confirmation.public_ref ||
          BigInt(receipt.collected_poisha) !== BigInt(expectedCollected)
        )
          throw new Error("EMAIL_RECEIPT_UNAVAILABLE");
        let pdf: Buffer;
        try {
          pdf = renderPaymentReceipt(receipt);
        } catch {
          throw new Error("EMAIL_RECEIPT_RENDER_FAILED");
        }
        if (pdf.length > MAX_RECEIPT_PDF_BYTES) throw new Error("EMAIL_RECEIPT_TOO_LARGE");
        attachments = [
          attachmentSchema.parse({
            filename: receiptFilename(receipt),
            content: pdf.toString("base64"),
          }),
        ];
      }
      const rendered = renderQueuedMessage(outbox, env.APP_URL, policy.encryptionKey, receipt);
      const args = messageSchema.parse({
        from: `Lead Nation Academy Admissions <${env.RESEND_FROM_EMAIL}>`,
        to: [outbox.recipient_email],
        ...rendered,
        ...(attachments ? { attachments } : {}),
        tags: [{ name: "lna_outbox_id", value: outbox.id }],
      });
      const fresh = sealEmailPayload(args, policy.encryptionKey, `message:${outbox.id}`);
      const expiresAt = new Date(
        Date.now() + (outbox.template === "application_recovery" ? 19 * 60_000 : 20 * 60 * 60_000)
      ).toISOString();
      const prepared = await admin.rpc("prepare_operational_email", {
        p_id: outbox.id,
        p_token: outbox.dispatch_token,
        p_ciphertext: fresh,
        p_expires_at: expiresAt,
      });
      if (prepared.error || typeof prepared.data !== "string")
        throw new Error("EMAIL_PREPARATION_FAILED");
      encrypted = prepared.data;
    }
    const args = messageSchema.parse(
      openEmailPayload(encrypted, policy.encryptionKey, `message:${outbox.id}`)
    );
    if (
      (encrypted.startsWith("v2.") && !args.attachments) ||
      (args.attachments && outbox.template !== "enrollment_confirmed_paid")
    )
      throw new Error("EMAIL_PREPARATION_FAILED");
    if (
      args.to[0].toLowerCase() !== outbox.recipient_email.toLowerCase() ||
      !args.tags.some((tag) => tag.name === "lna_outbox_id" && tag.value === outbox.id)
    )
      throw new Error("EMAIL_PREPARATION_FAILED");
    const begun = await admin.rpc("begin_operational_email_request", {
      p_id: outbox.id,
      p_token: outbox.dispatch_token,
    });
    if (begun.error || begun.data !== true) throw new Error("EMAIL_PREPARATION_FAILED");
    requestStarted = true;
    if (options?.senderOverride) {
      const result = await options.senderOverride.send({
        ...args,
        idempotencyKey: outbox.idempotency_key,
      });
      outcome = result.error
        ? {
            outcome: "failed",
            retryable: result.retryable === true,
            providerMessageId: null,
            error: "EMAIL_PROVIDER_REJECTED",
          }
        : classifyEmailResponse(200, { id: result.id });
    } else if (mode === "mock") {
      outcome = {
        outcome: "accepted",
        retryable: false,
        providerMessageId: `mock_resend_${outbox.id.replace(/-/g, "").slice(0, 24)}`,
        error: null,
      };
    } else {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": outbox.idempotency_key,
        },
        body: JSON.stringify(args),
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      outcome = classifyEmailResponse(response.status, await response.json().catch(() => null));
    }
  } catch (error) {
    const preparationCode =
      error instanceof Error &&
      [
        "EMAIL_RECEIPT_UNAVAILABLE",
        "EMAIL_RECEIPT_TOO_LARGE",
        "EMAIL_RECEIPT_RENDER_FAILED",
      ].includes(error.message)
        ? error.message
        : "EMAIL_PREPARATION_FAILED";
    outcome = requestStarted
      ? {
          outcome: "unknown",
          retryable: false,
          providerMessageId: null,
          error: "EMAIL_PROVIDER_OUTCOME_UNKNOWN",
        }
      : { outcome: "failed", retryable: false, providerMessageId: null, error: preparationCode };
  }
  const finalization = await admin
    .rpc("finish_operational_email", {
      p_id: outbox.id,
      p_token: outbox.dispatch_token,
      p_outcome: requestStarted ? outcome.outcome : "preparation_failed",
      p_provider_id: outcome.providerMessageId,
      p_error: outcome.error,
      p_retryable: outcome.retryable,
    })
    .then(
      (result) => result,
      () => null
    );
  if (!finalization || finalization.error || finalization.data !== true)
    return { sent: false, unknown: requestStarted, mode, error: "EMAIL_FINALIZATION_UNCONFIRMED" };
  return outcome.outcome === "accepted"
    ? { sent: true, mode, providerMessageId: outcome.providerMessageId }
    : {
        sent: false,
        unknown: outcome.outcome === "unknown",
        mode,
        error: outcome.error ?? "EMAIL_DISPATCH_FAILED",
      };
}

/** Keep the applicant's response independent of mail delivery. The database outbox is durable. */
export async function scheduleConfirmationEmail(
  id: string,
  options?: { senderOverride?: OutboxEmailSender; adminOverride?: SupabaseClient }
): Promise<void> {
  if (options?.senderOverride || options?.adminOverride || process.env.NODE_ENV === "test") {
    await dispatchEmailOutboxById(id, options).catch(() => null);
    return;
  }
  try {
    after(async () => {
      await dispatchEmailOutboxById(id).catch(() => null);
    });
  } catch {
    // Outside a request context, the authenticated scheduled worker will pick up the row.
  }
}
