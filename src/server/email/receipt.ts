import "server-only";
import { getOrganizationConfig } from "@/lib/content/organization";
import { renderReceipt } from "./receipt-design.mjs";

export { receiptSchema, type Receipt } from "@/lib/payment-receipt";
import { receiptSchema, type Receipt } from "@/lib/payment-receipt";
export function receiptFilename(receipt: Receipt) {
  return `${receipt.receipt_number}.pdf`;
}

export function renderPaymentReceipt(input: Receipt): Buffer {
  const receipt = receiptSchema.parse(input);
  const organization = getOrganizationConfig();
  const feeBreakdown =
    receipt.base_fee_poisha &&
    receipt.adjustment_poisha &&
    receipt.adjustment_kind &&
    BigInt(receipt.adjustment_poisha) > 0n &&
    BigInt(receipt.base_fee_poisha) - BigInt(receipt.adjustment_poisha) ===
      BigInt(receipt.collected_poisha)
      ? {
          basePoisha: receipt.base_fee_poisha,
          reductionPoisha: receipt.adjustment_poisha,
          label: receipt.adjustment_kind === "partial_waiver" ? "Partial waiver" : "Discount",
        }
      : undefined;

  return Buffer.from(
    renderReceipt({
      receiptNumber: receipt.receipt_number,
      applicationReference: receipt.public_ref,
      studentName: receipt.full_name,
      courseName: receipt.course_title,
      batch: receipt.batch_name,
      confirmedAt: receipt.confirmed_at,
      issuedAt: receipt.issued_at,
      issuerEmail: organization.email,
      issuerDomain: organization.domain,
      paymentMethod: { bkash: "bKash", bank_transfer: "Bank transfer", cash: "Cash" }[
        receipt.payment_method
      ],
      transactionId: receipt.transaction_id,
      paymentReference: receipt.payment_reference,
      collectedPoisha: receipt.collected_poisha,
      collectionKind: receipt.collection_kind,
      agreedTotalFeePoisha: receipt.agreed_total_fee_poisha,
      totalPaidPoisha: receipt.total_paid_poisha,
      outstandingPoisha: receipt.outstanding_poisha,
      balanceDueAt: receipt.balance_due_at,
      feeBreakdown,
      isTest: receipt.is_test,
    })
  );
}
