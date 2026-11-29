import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCurrentServerEnv } from "@/server/env";
import { createSupabaseAdminClient } from "@/server/supabase/clients";
import { dispatchEmailOutboxById } from "./resend";
import { getEmailDispatchPolicy } from "./policy";

export async function runEmailWorker(options?: { ids?: string[]; admin?: SupabaseClient }) {
  const env = parseCurrentServerEnv();
  const policy = getEmailDispatchPolicy(env);
  const summary = { checked: 0, accepted: 0, unknown: 0, deferred: 0, failed: 0, skipped: false };
  if (env.EMAIL_DISPATCH_MODE !== "live" || !policy.ready) return { ...summary, skipped: true };
  const admin = options?.admin ?? createSupabaseAdminClient();
  let ids = options?.ids;
  if (!ids) {
    const result = await admin.rpc("list_operational_email_ids", { p_limit: 8 });
    if (result.error || !Array.isArray(result.data) || result.data.some((id) => typeof id !== "string")) throw new Error("EMAIL_QUEUE_UNAVAILABLE");
    ids = result.data as string[];
  }
  const startedAt = Date.now();
  for (const id of ids.slice(0, 8)) {
    // At most 40s of new work; each provider call has a 12s deadline (< 60s route budget).
    if (Date.now() - startedAt >= 40_000) break;
    const result = await dispatchEmailOutboxById(id, { adminOverride: admin }).catch(() => null);
    summary.checked += 1;
    if (result?.sent) summary.accepted += 1;
    else if (result?.unknown) summary.unknown += 1;
    else if (result?.skipped) summary.deferred += 1;
    else summary.failed += 1;
    if (Date.now() - startedAt + policy.intervalMs >= 40_000) break;
    await new Promise((resolve) => setTimeout(resolve, policy.intervalMs));
  }
  return summary;
}
