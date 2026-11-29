"use client";

import React, { useActionState, useState } from "react";
import { Button } from "@/components/ui";
import { emailCopy, type EmailQueueRow } from "@/lib/email-operations";
import { manageEmail, processEmailQueue } from "./actions";

export function QueueDispatchForm() {
  const [state, action, pending] = useActionState(processEmailQueue, {});
  return <form action={action} className="space-y-2">
    <div className="flex flex-wrap gap-2">
      <Button type="submit" name="operation" value="send_pending" disabled={pending} className="min-h-11">Send Pending</Button>
      <Button type="submit" name="operation" value="retry_failed" variant="outline" disabled={pending} className="min-h-11">Retry Failed</Button>
    </div>
    <p className="text-sm text-text-secondary">{emailCopy.safeRetry}</p>
    {state.message && <p role="status" className="text-sm">{state.message}</p>}
  </form>;
}
export function EmailRecordForm({ row }: { row: EmailQueueRow }) {
  const [state, action, pending] = useActionState(manageEmail, {});
  const choices: Array<{ value: string; label: string }> = [];
  if (row.status === "pending") choices.push({ value: "send_pending", label: "Send queued email" });
  if (row.status === "failed") choices.push({ value: "retry", label: "Retry proven failure" });
  if (row.status === "unknown") choices.push({ value: "review", label: "Record review without sending" });
  if (["sent", "unknown", "failed"].includes(row.status) && row.template !== "application_recovery") {
    choices.push({ value: "resend", label: "Authorize a new send" });
  }
  const [selected, setSelected] = useState(choices[0]?.value ?? "");
  const operation = choices.some((choice) => choice.value === selected) ? selected : choices[0]?.value ?? "";
  const review = operation === "review" || operation === "resend";
  if (!choices.length) return null;
  const field = "min-h-11 w-full rounded-lg border border-border-default bg-surface-base px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary-600";
  return <form action={action} className="space-y-3 border-t border-border-subtle pt-3">
    <input type="hidden" name="id" value={row.id} /><input type="hidden" name="revision" value={row.updated_at} />
    <fieldset disabled={pending} aria-busy={pending} className="space-y-3">
      <label className="block space-y-1 text-sm"><span>Email action</span>
        <select className={field} name="operation" value={operation} onChange={(event) => setSelected(event.target.value)}>
          {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </select>
      </label>
      {review && <>
        <p className="text-sm text-status-warning-text">{emailCopy.duplicateWarning}</p>
        <label className="block space-y-1 text-sm"><span>Review note (required; do not paste credentials or recovery links)</span>
          <textarea className={field} name="reason" minLength={5} maxLength={500} rows={3} required />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="confirmed" value="yes" required />{emailCopy.acknowledgement}</label>
      </>}
      <Button type="submit" variant="outline" isLoading={pending} className="min-h-11">{operation === "review" ? "Save review" : "Continue"}</Button>
    </fieldset>
    {state.message && <p role="status" className="text-sm">{state.message}</p>}
  </form>;
}
