import { z } from "zod";
import { normalizeApplicationRef, normalizeEmail } from "./status";

export const recoveryRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request"),
    email: z.string().trim().email().max(160).transform(normalizeEmail),
    reference: z
      .string()
      .max(32)
      .transform(normalizeApplicationRef)
      .refine((value) => !value || /^LNA-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(value))
      .default(""),
  }),
  z.object({ action: z.literal("redeem"), token: z.string().regex(/^[a-f0-9]{64}$/) }),
]);

export const recoveredCollectionReceiptSchema = z.object({
  collectionId: z.string().uuid(),
  receiptNumber: z.string(),
  collectionKind: z.string(),
  collectedPoisha: z.string(),
  collectedAt: z.string(),
  receiptToken: z.string().max(4096),
});

export const recoveredFinancialObligationSchema = z.object({
  paymentOption: z.string(),
  pricingTier: z.string(),
  financialStatus: z.string(),
  agreedTotalFeePoisha: z.string(),
  verifiedPaidPoisha: z.string(),
  adjustedPoisha: z.string(),
  outstandingPoisha: z.string(),
  agreedBalanceDueAt: z.string().nullable(),
  canPayBalance: z.boolean(),
  hasUnresolvedAttempt: z.boolean(),
  balancePaymentToken: z.string().max(4096).optional(),
  pendingVerifyToken: z.string().max(4096).optional(),
});

export const recoveryResultSchema = z.object({
  applications: z
    .array(
      z.object({
        reference: z.string(),
        receiptToken: z.string().max(4096).optional(),
        collectionReceipts: z.array(recoveredCollectionReceiptSchema).optional(),
        financialObligation: recoveredFinancialObligationSchema.optional(),
        course: z.string(),
        batch: z.string(),
        status: z.enum([
          "application_in_process",
          "pending",
          "confirmed",
          "review_hold",
          "expired",
          "cancelled",
          "moved",
        ]),
        paymentStatus: z.enum([
          "not_required",
          "pending_verification",
          "booking_confirmed",
          "partially_paid",
          "verified",
          "rejected",
          "review_hold",
        ]),
      })
    )
    .max(20),
});
export type RecoveredApplication = z.infer<typeof recoveryResultSchema>["applications"][number];
export const recoveryNotice =
  "If an application matches that email address, we will send a secure link. Check your inbox and spam folder. You can request another link after 10 minutes.";
export const recoveryStatusLabels: Record<RecoveredApplication["status"], string> = {
  application_in_process: "Application in process",
  pending: "Payment pending",
  confirmed: "Enrollment confirmed",
  review_hold: "Under review",
  expired: "Reservation expired",
  cancelled: "Cancelled",
  moved: "Moved to another batch",
};
export const recoveryPaymentLabels: Record<RecoveredApplication["paymentStatus"], string> = {
  not_required: "No payment required",
  pending_verification: "Awaiting payment verification",
  booking_confirmed: "Booking confirmed · balance remaining",
  partially_paid: "Partially paid · balance remaining",
  verified: "Payment verified",
  rejected: "Payment not verified",
  review_hold: "Payment under review",
};
