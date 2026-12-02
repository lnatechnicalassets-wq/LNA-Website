import test from "node:test";
import assert from "node:assert/strict";
import { renderReceipt } from "../../src/server/email/receipt-design.mjs";
import { sealEmailPayload, openEmailPayload } from "../../src/server/email/transport-security.mjs";
const key = Buffer.alloc(32, 7).toString("base64");
const context = "recovery:00000000-0000-4000-8000-000000000001";

// Exercise the real renderer, base64 transport and encrypted retry payload together.
test("official generated PDF fits the enlarged message envelope and round trips byte-for-byte", () => {
  const pdf = Buffer.from(renderReceipt({ receiptNumber: "LNA-R-M33A-0001", applicationReference: "LNA-M33A-0001", studentName: "Synthetic fixture", courseName: "Fixture course", batch: "Fixture batch", confirmedAt: "2026-11-29T00:00:00Z", issuedAt: "2026-11-29T00:00:00Z", issuerEmail: "info@example.invalid", issuerDomain: "example.invalid", paymentMethod: "bKash", transactionId: "FIXTURE-001", collectedPoisha: "5000", isTest: false }));
  const message = { to: ["fixture@example.invalid"], html: "<p>Fixture</p>", text: "Fixture", attachments: [{ filename: "LNA-R-M33A-0001.pdf", content: pdf.toString("base64") }] };
  assert.ok(pdf.length <= 524288);
  assert.ok(Buffer.byteLength(JSON.stringify(message)) > 262144);
  const envelope = sealEmailPayload(message, key, "message:m33-fixture");
  assert.ok(envelope.startsWith("v2."));
  assert.ok(envelope.length < 1400000);
  assert.ok(!envelope.includes(message.attachments[0].content));
  assert.deepEqual(openEmailPayload(envelope, key, "message:m33-fixture"), message);
  assert.deepEqual(Buffer.from(openEmailPayload(envelope, key, "message:m33-fixture").attachments[0].content, "base64"), pdf);
  assert.throws(() => openEmailPayload(envelope, key, "message:other-fixture"));
  assert.throws(() => openEmailPayload(envelope, key, context));
  assert.throws(() => openEmailPayload(envelope.replace(/^v2\./, "v1."), key, "message:m33-fixture"));
});
test("larger message envelopes remain bounded without raising recovery envelope limits", () => {
  assert.throws(() => sealEmailPayload({ attachments: [{ content: "x".repeat(1048576) }] }, key, "message:m33-fixture"));
  assert.throws(() => openEmailPayload("x".repeat(1400001), key, "message:m33-fixture"));
  assert.throws(() => sealEmailPayload("x".repeat(262144), key, context));
});
