export function hasEmailEncryptionKey(value: unknown): boolean;
export function sealEmailPayload(value: unknown, keyBase64: string, context: string): string;
export function openEmailPayload(envelope: string, keyBase64: string, context: string): unknown;
export function verifyResendSignature(body: string, headers: { id: string | null; timestamp: string | null; signature: string | null }, secret: string, nowSeconds?: number): boolean;
export interface EmailTransportOutcome {
  outcome: "accepted" | "failed" | "unknown";
  retryable: boolean;
  providerMessageId: string | null;
  error: string | null;
}
export function classifyEmailResponse(status: number, body: unknown): EmailTransportOutcome;

export function hasResendSigningKey(value: unknown): boolean;
