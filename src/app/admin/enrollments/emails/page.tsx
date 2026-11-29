import React from "react";
import Link from "next/link";
import { AdminPortalShell } from "@/components/admin/admin-portal-shell";
import { adminPaths } from "@/lib/admin-navigation";
import { emailCopy, emailFilters, emailQueuePath, emailQueueSchema, emailStatusLabels, emailTemplateLabels } from "@/lib/email-operations";
import { requireAdminPage } from "@/server/admin/page-auth";
import { hasRuntimeStaffPermission } from "@/server/auth/permissions";
import { createSupabaseAdminClient } from "@/server/supabase/clients";
import { parseCurrentServerEnv } from "@/server/env";
import { getEmailDispatchPolicy } from "@/server/email/policy";
import { EmailRecordForm, QueueDispatchForm } from "./email-forms";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const date = (value: string | null) => value ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value)) : "Not recorded";
export default async function EmailQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireAdminPage("enrollments:read");
  const query = await searchParams;
  const status = typeof query.status === "string" && emailFilters.some((filter) => filter === query.status) ? query.status : "";
  const page = typeof query.page === "string" && /^\d{1,4}$/.test(query.page) ? Math.min(4001, Math.max(1, Number(query.page))) : 1;
  const env = parseCurrentServerEnv();
  const policy = getEmailDispatchPolicy(env);
  const canManage = hasRuntimeStaffPermission(staff.role, "email:retry", { adminActivated: Boolean(staff.adminActivated) });
  const { data, error } = await createSupabaseAdminClient().rpc("list_staff_email_queue", { p_actor: staff.userId, p_status: status, p_offset: (page - 1) * 25 });
  const list = emailQueueSchema.safeParse(data);
  const href = (number: number, filter = status) => `${emailQueuePath}?${new URLSearchParams({ page: String(number), status: filter })}`;
  return <AdminPortalShell staff={staff} currentPath={adminPaths.admissions}>
    <section className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <Link href={adminPaths.admissions} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-900 underline">Back to Admissions</Link>
      <header className="space-y-2"><h1 className="text-2xl font-bold text-primary-900">{emailCopy.title}</h1><p className="text-sm text-text-secondary">{emailCopy.description}</p></header>
      <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-muted p-4 text-sm">
        <p>Dispatch mode: <strong>{env.EMAIL_DISPATCH_MODE}</strong>. {policy.ready ? "Configuration gates satisfied; delivery still requires provider evidence." : "Sending is blocked until verified limits, encryption and provider settings are configured."}</p>
        <p>Configured local safeguards: {policy.daily} attempts / rolling 24 hours; {policy.monthly} / rolling 31 days. These are not a live provider balance.</p>
        {list.success && <p>Last queue-worker check (Dhaka): {date(list.data.last_worker_at)}. Live claims in the last 24 hours: {list.data.live_claims_24h}.</p>}
      </div>
      {canManage && <QueueDispatchForm />}
      <nav aria-label="Email queue filters" className="flex flex-wrap gap-2">{emailFilters.map((filter) => <Link key={filter} href={href(1, filter)} aria-current={filter === status ? "page" : undefined} className="inline-flex min-h-11 items-center rounded-lg border border-border-default px-3 text-sm font-medium text-primary-900 focus-visible:outline-2 focus-visible:outline-primary-600">{filter === "attention" ? "Needs attention" : emailStatusLabels[filter] ?? "All"}</Link>)}</nav>
      {error || !list.success ? <p role="alert">The email queue could not be loaded. Verify the database migration and reload.</p> : <>
        <p className="text-sm text-text-secondary">{list.data.total} records. Times are shown in Asia/Dhaka.</p>
        {!list.data.rows.length && <p className="rounded-xl border border-border-subtle p-4">No email records on this page.</p>}
        {list.data.rows.map((row) => <article key={row.id} className="space-y-3 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
          <header className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold text-primary-900">{emailTemplateLabels[row.template] ?? row.template}</h2><Link className="underline" href={`${adminPaths.admissions}/${row.enrollment_id}`}>{row.public_ref}</Link></header>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-text-secondary">Recipient</dt><dd className="break-all">{row.recipient_email}</dd></div>
            <div><dt className="text-text-secondary">Send state</dt><dd>{emailStatusLabels[row.status]}</dd></div>
            <div><dt className="text-text-secondary">Delivery evidence</dt><dd>{row.delivery_status ? emailStatusLabels[row.delivery_status] ?? row.delivery_status : "No provider delivery evidence"}</dd></div>
            <div><dt className="text-text-secondary">Created</dt><dd>{date(row.created_at)}</dd></div>
            <div><dt className="text-text-secondary">Eligibility</dt><dd>{row.eligibility.replaceAll("_", " ")}</dd></div>
            <div><dt className="text-text-secondary">Last diagnostic</dt><dd className="break-all">{row.last_error ?? "None"}</dd></div>
          </dl>
          {row.reviewed_at && <p className="text-sm">Reviewed {date(row.reviewed_at)}: {row.review_reason}</p>}
          {row.replaces_id && <p className="text-sm">This is a replacement intent. The original attempt remains in history.</p>}
          <details className="text-sm"><summary className="min-h-11 cursor-pointer py-3 font-medium">Recent attempts ({row.attempts.length})</summary>
            {row.attempts.length ? <ol className="space-y-2">{row.attempts.map((attempt, index) => <li key={`${attempt.claimed_at}-${index}`} className="break-words rounded-lg bg-surface-muted p-3">{date(attempt.claimed_at)} - {attempt.mode} - {attempt.outcome.replaceAll("_", " ")}{attempt.error_code ? ` - ${attempt.error_code}` : ""}{attempt.provider_message_id ? ` - Provider ID: ${attempt.provider_message_id}` : ""}</li>)}</ol> : <p>No attempts recorded by the new worker.</p>}
          </details>
          {canManage && <EmailRecordForm row={row} />}
        </article>)}
        <nav aria-label="Email queue pages" className="flex justify-between text-sm">{page > 1 ? <Link className="min-h-11 py-3 underline" href={href(page - 1)}>Previous</Link> : <span />}{page * 25 < list.data.total && <Link className="min-h-11 py-3 underline" href={href(page + 1)}>Next</Link>}</nav>
      </>}
    </section>
  </AdminPortalShell>;
}
