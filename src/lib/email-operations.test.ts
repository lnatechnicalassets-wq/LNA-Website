import { describe, expect, it } from "vitest";
import { emailOperationSchema, emailStatusLabels } from "./email-operations";
import { lifecycleInputSchema } from "./admission-lifecycle";
describe("Email operation contracts", () => {
  const input = { id: "e3200000-0000-4000-8000-000000000001", revision: "2026-11-29T00:00:00Z" };
  it("does not equate provider acceptance with delivery", () => { expect(emailStatusLabels.sent).toBe("Accepted by provider"); expect(emailStatusLabels.delivered).toBe("Delivered to recipient server"); });
  it("requires explicit acknowledgement for unknown review and resend", () => { expect(emailOperationSchema.safeParse({ ...input, operation: "resend" }).success).toBe(false); expect(emailOperationSchema.safeParse({ ...input, operation: "resend", reason: "Reviewed provider history", confirmed: "yes" }).success).toBe(true); });
  it("keeps cancellation notification off unless explicitly selected", () => { expect(lifecycleInputSchema.parse({ ...input, operation: "cancel", destination: "", reason: "Requested cancellation", attested: "yes" }).notify).toBe("no"); });
});
