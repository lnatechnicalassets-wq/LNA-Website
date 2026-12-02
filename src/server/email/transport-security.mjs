import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** Pure, dependency-free primitives. Called only from server-only email modules. */
function decodeKey(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(value)) throw new Error("EMAIL_KEY_INVALID");
  const key = Buffer.from(value, "base64");
  if (key.length !== 32 || key.toString("base64") !== value) throw new Error("EMAIL_KEY_INVALID");
  return key;
}
export function hasEmailEncryptionKey(value) {
  try { decodeKey(value); return true; } catch { return false; }
}
// Version 2 is reserved for PDF-bearing messages. Old workers fail closed on v2
// instead of stripping an attachment from a frozen provider payload. Recovery and
// legacy messages retain the exact v1 limits and authenticated-data format.
const limits = (version) => version === "v2"
  ? { plaintext: 1048576, envelope: 1400000 }
  : { plaintext: 262144, envelope: 360000 };
export function sealEmailPayload(value, keyBase64, context) {
  if (typeof context !== "string" || context.length < 8) throw new Error("EMAIL_CONTEXT_INVALID");
  const version = context.startsWith("message:") && value && typeof value === "object" && Array.isArray(value.attachments) && value.attachments.length > 0 ? "v2" : "v1";
  const raw = JSON.stringify(value);
  if (!raw || Buffer.byteLength(raw) > limits(version).plaintext) throw new Error("EMAIL_PAYLOAD_INVALID");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", decodeKey(keyBase64), iv);
  cipher.setAAD(Buffer.from(`lna-email-${version}:${context}`, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(raw, "utf8"), cipher.final()]);
  return [version, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}
export function openEmailPayload(envelope, keyBase64, context) {
  if (typeof context !== "string" || typeof envelope !== "string" || envelope.length > limits("v2").envelope) throw new Error("EMAIL_ENVELOPE_INVALID");
  const parts = envelope.split(".");
  const version = parts[0];
  if (parts.length !== 4 || !["v1", "v2"].includes(version) || (version === "v2" && !context.startsWith("message:")) || envelope.length > limits(version).envelope || parts.slice(1).some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) throw new Error("EMAIL_ENVELOPE_INVALID");
  const iv = Buffer.from(parts[1], "base64url");
  const tag = Buffer.from(parts[2], "base64url");
  if (iv.length !== 12 || tag.length !== 16) throw new Error("EMAIL_ENVELOPE_INVALID");
  const decipher = createDecipheriv("aes-256-gcm", decodeKey(keyBase64), iv);
  decipher.setAAD(Buffer.from(`lna-email-${version}:${context}`, "utf8"));
  decipher.setAuthTag(tag);
  try {
    const plaintext = Buffer.concat([decipher.update(Buffer.from(parts[3], "base64url")), decipher.final()]);
    if (plaintext.length > limits(version).plaintext) throw new Error("EMAIL_PAYLOAD_INVALID");
    return JSON.parse(plaintext.toString("utf8"));
  } catch { throw new Error("EMAIL_ENVELOPE_INVALID"); }
}

export function hasResendSigningKey(secret) {
  if (typeof secret !== "string" || !secret.startsWith("whsec_")) return false;
  const encoded = secret.slice(6);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  const key = Buffer.from(encoded, "base64");
  return key.length >= 16 && key.length <= 64 && key.toString("base64").replace(/=+$/, "") === encoded.replace(/=+$/, "");
}

/** Svix v1 protocol: sign the original bytes; bounded clock tolerance; rotation signatures. */
export function verifyResendSignature(body, headers, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (typeof body !== "string" || Buffer.byteLength(body) > 65536 || typeof secret !== "string" || !secret.startsWith("whsec_")) return false;
  const { id, timestamp, signature } = headers;
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(id) || typeof timestamp !== "string" || !/^\d{10}$/.test(timestamp) || typeof signature !== "string" || signature.length > 2048) return false;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(nowSeconds - seconds) > 300) return false;
  const encoded = secret.slice(6);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  const key = Buffer.from(encoded, "base64");
  if (key.length < 16 || key.length > 64 || key.toString("base64").replace(/=+$/, "") !== encoded.replace(/=+$/, "")) return false;
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`, "utf8").digest();
  return signature.split(/\s+/).some((entry) => {
    const [version, value, extra] = entry.split(",");
    if (version !== "v1" || !value || extra !== undefined || !/^[A-Za-z0-9+/]{43}=$/.test(value)) return false;
    const candidate = Buffer.from(value, "base64");
    return candidate.length === expected.length && timingSafeEqual(expected, candidate);
  });
}

/** A server error, timeout, or malformed success cannot prove that no email was accepted. */
export function classifyEmailResponse(status, body) {
  if (status >= 200 && status < 300 && body && typeof body === "object" && typeof body.id === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(body.id)) {
    return { outcome: "accepted", retryable: false, providerMessageId: body.id, error: null };
  }
  if (status >= 400 && status < 500 && ![408, 409].includes(status)) {
    return { outcome: "failed", retryable: status === 429, providerMessageId: null, error: `EMAIL_PROVIDER_HTTP_${status}` };
  }
  return { outcome: "unknown", retryable: false, providerMessageId: null, error: "EMAIL_PROVIDER_OUTCOME_UNKNOWN" };
}
