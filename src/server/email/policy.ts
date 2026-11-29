import "server-only";
import { createHash } from "node:crypto";
import type { ServerEnv } from "@/server/env";
import { hasEmailEncryptionKey, hasResendSigningKey } from "./transport-security.mjs";

export function getEmailDispatchPolicy(env: ServerEnv) {
  const live = env.EMAIL_DISPATCH_MODE === "live";
  const encryptionKey = env.EMAIL_PAYLOAD_ENCRYPTION_KEY ?? (
    env.EMAIL_DISPATCH_MODE === "mock" && env.NODE_ENV !== "production"
      ? createHash("sha256").update(`lna:mock-email:${env.APP_SECRET}`).digest("base64")
      : ""
  );
  const daily = env.EMAIL_DAILY_SEND_LIMIT ?? 0;
  const monthly = env.EMAIL_MONTHLY_SEND_LIMIT ?? 0;
  const recoveryDaily = env.EMAIL_RECOVERY_DAILY_LIMIT ?? 0;
  const noticeDaily = env.EMAIL_NOTICE_DAILY_LIMIT ?? 0;
  const intervalMs = env.EMAIL_MIN_SEND_INTERVAL_MS ?? 1000;
  const limitsReady = env.EMAIL_PROVIDER_LIMITS_VERIFIED === "true" && daily > 0 && monthly >= daily &&
    recoveryDaily >= 0 && noticeDaily >= 0 && recoveryDaily + noticeDaily < daily;
  const ready = env.EMAIL_DISPATCH_MODE !== "disabled" && hasEmailEncryptionKey(encryptionKey) &&
    (!live || (limitsReady && Boolean(env.RESEND_API_KEY) && hasResendSigningKey(env.RESEND_WEBHOOK_SECRET))) &&
    !(env.NODE_ENV === "production" && env.EMAIL_DISPATCH_MODE === "mock");
  return { ready, encryptionKey, daily, monthly, recoveryDaily, noticeDaily, intervalMs };
}
