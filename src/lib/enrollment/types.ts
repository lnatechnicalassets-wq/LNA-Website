export interface ProgramQuestion {
  id: string;
  label: string;
  type: "text" | "select" | "textarea";
  placeholder?: string;
  options?: string[];
  required: boolean;
}

export interface BankDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch?: string;
  routingNumber?: string;
}

export interface BkashPaymentConfig {
  enabled: boolean;
  merchantName: string;
  merchantNumber: string;
  qrImageSrc: string;
  qrImageAlt: string;
  instruction: string;
  hostedInstruction?: string;
  sandboxLabel?: string;
}

export interface BankTransferConfig {
  enabled: boolean;
  instruction: string;
  bankDetails: BankDetails | null;
}

export interface EnrollmentConfig {
  programQuestions: Record<string, ProgramQuestion[]>;
  programQuestionVersions?: Record<string, number>;
  payment: {
    submissionEnabled: boolean;
    bkash: BkashPaymentConfig;
    bankTransfer: BankTransferConfig;
  };
}

export type PaymentMethod = "bkash" | "bank_transfer";

export type EnrollmentStep =
  | "program"
  | "details"
  | "questions"
  | "review"
  | "payment"
  | "pending_verification"
  | "review_hold"
  | "payment_failed"
  | "confirmed";

export type EnrollmentOutcomeType =
  | "confirmed"
  | "pending"
  | "review_hold"
  | "failed"
  | "cancelled"
  | "moved"
  | "invalid";

export interface EnrollmentOutcomeSummary {
  outcome: EnrollmentOutcomeType;
  applicationReference: string;
  courseTitle: string;
  batchName: string;
  payablePoisha: number;
  paymentMethod: "bkash" | "free" | "bank_transfer" | "cash" | "full_fee_waiver";
  status: string;
  holdExpiresAt: string | null;
  canRetry: boolean;
  paymentErrorMessage?: string;
  outcomeToken: string;
  paymentOption?: "free" | "booking" | "full_payment" | "installment" | "manual_staff" | "waiver";
  agreedTotalFeePoisha?: number;
  verifiedPaidPoisha?: number;
  outstandingPoisha?: number;
  agreedBalanceDueAt?: string | null;
  financialStatus?: string;
  latestCollectionPoisha?: number;
  latestCollectionKind?: string;
}

export interface EnrollmentState {
  courseId: string;
  batchId: string;
  fullName: string;
  email: string;
  whatsapp: string;
  answers: Record<string, string>;
  paymentMethod: PaymentMethod;
  applicationReference: string;
  isFree: boolean;
}
