import { z } from "zod";

export const emailQueuePath = "/admin/enrollments/emails";
export const emailStatuses = ["pending", "sending", "sent", "failed", "unknown", "superseded"] as const;
export const emailFilters = ["", "attention", ...emailStatuses] as const;
export const emailStatusLabels: Record<string, string> = {
  pending: "Queued", sending: "Processing", sent: "Accepted by provider", failed: "Send failed",
  unknown: "Outcome unknown - review required", superseded: "Superseded", accepted: "Accepted by provider",
  delayed: "Delivery delayed", delivered: "Delivered to recipient server", bounced: "Bounced",
  complained: "Spam complaint", suppressed: "Recipient suppressed",
};
export const emailTemplateLabels: Record<string, string> = {
  enrollment_confirmed_paid: "Paid admission confirmation", enrollment_confirmed_free: "Free admission confirmation",
  application_recovery: "Secure application link", admission_moved: "Batch movement notice",
  admission_cancelled: "Cancellation notice", enrollment_review_hold: "Admission review",
};
const attemptSchema = z.object({
  claimed_at: z.string(), request_started_at: z.string().nullable(), finished_at: z.string().nullable(),
  outcome: z.string(), mode: z.enum(["live", "mock"]), error_code: z.string().nullable(), provider_message_id: z.string().nullable(),
});
export const emailQueueRowSchema = z.object({
  id: z.string().uuid(), enrollment_id: z.string().uuid(), public_ref: z.string(), template: z.string(),
  recipient_email: z.string(), status: z.enum(emailStatuses), delivery_status: z.string().nullable(),
  delivery_occurred_at: z.string().nullable(), retry_count: z.number().int(), retryable: z.boolean(),
  last_error: z.string().nullable(), provider_message_id: z.string().nullable(), sent_at: z.string().nullable(),
  created_at: z.string(), updated_at: z.string(), reviewed_at: z.string().nullable(), review_reason: z.string().nullable(),
  replaces_id: z.string().uuid().nullable(), eligibility: z.string(), attempts: z.array(attemptSchema),
});
export const emailQueueSchema = z.object({
  rows: z.array(emailQueueRowSchema), total: z.number().int().nonnegative(), last_worker_at: z.string().nullable(),
  live_claims_24h: z.number().int().nonnegative(),
});
export type EmailQueueRow = z.infer<typeof emailQueueRowSchema>;
export type EmailActionState = { message?: string };
export const emailOperationSchema = z.object({
  id: z.string().uuid(), revision: z.string().datetime({ offset: true }),
  operation: z.enum(["send_pending", "retry", "review", "resend"]),
  reason: z.string().trim().max(500).default(""), confirmed: z.enum(["yes", "no"]).default("no"),
}).superRefine((value, ctx) => {
  if (["review", "resend"].includes(value.operation) && (value.reason.length < 5 || value.confirmed !== "yes")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "A review note and duplicate-send acknowledgement are required." });
  }
});
export const emailOperationMessages: Record<string, string> = {
  invalid: "Check the selected record and operation.", stale: "This email changed. Reload before continuing.",
  missing: "This email record is unavailable.", busy: "Another operation is processing this record. Try again later.",
  ineligible: "This record cannot be sent in its current state. Check its eligibility and recipient.",
  review_required: "Record your review and acknowledge that another copy may be received.",
  already_replaced: "A replacement intent already exists. Review it rather than creating another.",
  expired_message: "This frozen message has expired. Use a reviewed new send, or request a new recovery link.",
  unavailable: "The email operation could not be completed. Check the queue before trying again.",
};
export const emailCopy = {
  title: "Email queue", description: "Admission confirmations, secure recovery and selected admission notices. Delivery is independent of admission and payment status.",
  duplicateWarning: "The previous email may already have arrived. A new send can produce another copy. Review provider evidence first; do not use resend to guess an unknown outcome.",
  acknowledgement: "I reviewed the previous attempt and understand the recipient may receive another copy.",
  safeRetry: "Retry Failed processes only due, automatically retryable failures. Unknown outcomes are never included.",
};
export const receiptCopy = {
  title: "Payment receipt", open: "View secure payment receipt", close: "Close receipt", loading: "Checking receipt access...",
  error: "Receipt access is unavailable or expired. Request a fresh secure application link to try again.",
  notice: "This is the original verified collection. A batch movement does not create another payment or receipt.",
};
export type ReceiptBranding = { name: string; email: string; phone: string; logo: string };
