import { z } from "zod";

const timestamp = z.string().datetime({ offset: true });
const poisha = z.string().regex(/^\d+$/);

export const receiptSchema = z.object({
  receipt_number: z.string().regex(/^LNA-R-[A-Z0-9-]+$/),
  public_ref: z.string(),
  full_name: z.string(),
  course_title: z.string(),
  batch_name: z.string(),
  confirmed_at: timestamp,
  issued_at: timestamp,
  collected_poisha: z.string().regex(/^[1-9]\d*$/),
  agreed_total_fee_poisha: poisha.optional(),
  total_paid_poisha: poisha.optional(),
  outstanding_poisha: poisha.optional(),
  collection_kind: z
    .enum(["booking", "full_payment", "balance_settlement", "installment", "staff_manual"])
    .optional(),
  balance_due_at: timestamp.optional(),
  base_fee_poisha: poisha.optional(),
  adjustment_poisha: poisha.optional(),
  adjustment_kind: z.enum(["discount", "partial_waiver"]).optional(),
  transaction_id: z.string().min(1).optional(),
  payment_reference: z.string().min(1).optional(),
  payment_method: z.enum(["bkash", "bank_transfer", "cash"]),
  is_test: z.boolean(),
});
export type Receipt = z.infer<typeof receiptSchema>;
