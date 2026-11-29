"use client";

import { useActionState } from "react";
import { retryConfirmationEmail } from "./email-retry-actions";

export function EmailRetryForm({ id, enrollmentId, revision, operation }: {
  id: string; enrollmentId: string; revision: string; operation: "send_pending" | "retry";
}) {
  const [state, action, pending] = useActionState(retryConfirmationEmail, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="operation" value={operation} />
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-md border border-border-default px-3 text-xs font-medium text-primary-900 disabled:opacity-50"
      >
        {pending ? "Checking…" : operation === "send_pending" ? "Send queued confirmation" : "Retry proven failure"}
      </button>
      {state.message && (
        <p role="status" className="text-xs">
          {state.message}
        </p>
      )}
    </form>
  );
}
