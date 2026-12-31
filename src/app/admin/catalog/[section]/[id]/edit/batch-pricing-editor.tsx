import "server-only";

import React from "react";
import { BatchPricingForm } from "@/components/admin/batch-pricing-form";
import { loadBatchPricingWorkspace } from "@/server/admin/batch-pricing";
import { saveBatchPricing } from "./batch-pricing-actions";

export async function BatchPricingEditor({ id, saved }: { id: string; saved?: boolean }) {
  const workspace = await loadBatchPricingWorkspace(id).catch(() => null);
  if (!workspace) {
    return (
      <section
        id="batch-pricing"
        className="space-y-3 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-6"
      >
        <h2 className="text-lg font-semibold text-primary-900">
          Versioned pricing & payment rules
        </h2>
        <p role="alert" className="text-sm text-status-danger-text">
          Payment configuration could not be loaded.
        </p>
      </section>
    );
  }

  return (
    <section
      id="batch-pricing"
      className="space-y-4 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-6"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-primary-900">
          Versioned pricing & payment rules
        </h2>
        <p className="text-sm text-text-secondary">
          Configure regular and early-bird fees, booking deposits, remaining-balance deadlines, and
          optional installments. Existing accepted student agreements remain locked at their agreed
          terms.
        </p>
      </div>
      {saved && (
        <p role="status" className="text-sm font-medium text-status-success-text">
          Published new payment configuration version.
        </p>
      )}
      <BatchPricingForm
        key={`pv-${workspace.current.versionNumber}`}
        workspace={workspace}
        save={saveBatchPricing.bind(null, { batchId: id })}
      />
    </section>
  );
}
