// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { ServerEnv } from "@/server/env";
import { getEmailDispatchPolicy } from "./policy";
const fixture = (overrides: Partial<ServerEnv> = {}) => ({
  NODE_ENV: "test", EMAIL_DISPATCH_MODE: "live", APP_SECRET: "fixture-application-secret-at-least-32-characters",
  EMAIL_PAYLOAD_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
  RESEND_API_KEY: "re_fixture", RESEND_WEBHOOK_SECRET: `whsec_${Buffer.alloc(32, 9).toString("base64")}`,
  EMAIL_PROVIDER_LIMITS_VERIFIED: "true", EMAIL_DAILY_SEND_LIMIT: 100, EMAIL_MONTHLY_SEND_LIMIT: 2000,
  EMAIL_RECOVERY_DAILY_LIMIT: 20, EMAIL_NOTICE_DAILY_LIMIT: 20, EMAIL_MIN_SEND_INTERVAL_MS: 1000,
  ...overrides,
} as ServerEnv);
describe("Verified email activation policy", () => {
  it("requires deliberate activation and a verified budget", () => {
    expect(getEmailDispatchPolicy(fixture()).ready).toBe(true);
    expect(getEmailDispatchPolicy(fixture({ EMAIL_DISPATCH_MODE: "disabled" })).ready).toBe(false);
    expect(getEmailDispatchPolicy(fixture({ EMAIL_PROVIDER_LIMITS_VERIFIED: "false" })).ready).toBe(false);
  });
  it("requires correctly formed encryption and webhook keys", () => {
    expect(getEmailDispatchPolicy(fixture({ EMAIL_PAYLOAD_ENCRYPTION_KEY: undefined })).ready).toBe(false);
    expect(getEmailDispatchPolicy(fixture({ EMAIL_PAYLOAD_ENCRYPTION_KEY: "not-a-key" })).ready).toBe(false);
    expect(getEmailDispatchPolicy(fixture({ RESEND_WEBHOOK_SECRET: "whsec_invalid" })).ready).toBe(false);
    expect(getEmailDispatchPolicy(fixture({ RESEND_API_KEY: undefined })).ready).toBe(false);
  });
  it("reserves confirmation capacity instead of guessing an account allowance", () => {
    expect(getEmailDispatchPolicy(fixture({ EMAIL_DAILY_SEND_LIMIT: undefined })).ready).toBe(false);
    expect(getEmailDispatchPolicy(fixture({ EMAIL_MONTHLY_SEND_LIMIT: 50 })).ready).toBe(false);
    expect(getEmailDispatchPolicy(fixture({ EMAIL_RECOVERY_DAILY_LIMIT: 50, EMAIL_NOTICE_DAILY_LIMIT: 50 })).ready).toBe(false);
  });
  it("allows reproducible local mock encryption but never production mock delivery", () => {
    const mock = fixture({ EMAIL_DISPATCH_MODE: "mock", EMAIL_PAYLOAD_ENCRYPTION_KEY: undefined, RESEND_WEBHOOK_SECRET: undefined });
    expect(getEmailDispatchPolicy(mock).ready).toBe(true);
    expect(getEmailDispatchPolicy(mock).encryptionKey).toEqual(getEmailDispatchPolicy(mock).encryptionKey);
    expect(getEmailDispatchPolicy({ ...mock, NODE_ENV: "production" }).ready).toBe(false);
  });
});
