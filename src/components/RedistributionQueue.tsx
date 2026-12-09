/**
 * Smart Redistribution & Human-in-the-Loop Approval Queue component.
 * @module components/RedistributionQueue
 */

import { CheckCircle2, Truck, XCircle } from "lucide-react";
import type { TransferProposal } from "../shared/schemas.js";

/** Props accepted by RedistributionQueue. */
export interface RedistributionQueueProps {
  readonly proposals: readonly TransferProposal[];
  readonly isBusy: boolean;
  readonly onApprove: (proposalId: string) => void;
  readonly onReject: (proposalId: string) => void;
  readonly onInspect: (proposalId: string) => void;
}

/** Render actionable transfer proposal cards with Approve/Dismiss controls. */
export function RedistributionQueue({
  proposals,
  isBusy,
  onApprove,
  onReject,
  onInspect,
}: RedistributionQueueProps): JSX.Element {
  return (
    <section
      aria-labelledby="redistribution-heading"
      className="rounded-xl border border-slate-300 bg-white p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="redistribution-heading" className="flex items-center gap-2 text-lg font-bold">
            <Truck className="h-5 w-5 text-clinical-primary" aria-hidden="true" />
            <span>Smart Redistribution &amp; Approval Queue</span>
          </h2>
          <p className="text-sm text-slate-600">
            Prioritizes near-expiry surplus batches with 14-day donor buffers and cold chain.
          </p>
        </div>
        <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-900">
          {proposals.length} {proposals.length === 1 ? "proposal" : "proposals"}
        </span>
      </div>

      {proposals.length === 0 ? (
        <p className="text-sm text-slate-600">
          No pending transfer proposals. All covered stockout risks are stabilized.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {proposals.map((prop) => (
            <article
              key={prop.proposal_id}
              className="flex flex-col gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {prop.source_facility_name} -&gt; {prop.dest_facility_name}
                </h3>
                <p className="text-xs font-semibold text-slate-700">
                  {prop.medicine_name} | Batch {prop.batch_id} | Qty: {prop.quantity} units
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                <span
                  className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-emerald-900"
                >
                  Cold Chain: {prop.cold_chain_ok ? "PASS" : "FAIL"}
                </span>
                <span
                  className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-emerald-900"
                >
                  Donor Buffer: {prop.donor_post_transfer_days}d PASS
                </span>
                <span
                  className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-900"
                >
                  ETA: {prop.eta_hours}h
                </span>
                <span
                  className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-900"
                >
                  Waste Saved: {prop.expiry_waste_saved_units}u (${prop.cost_saved_usd.toFixed(2)})
                </span>
              </div>
              <p className="text-xs text-slate-700">{prop.ai_rationale}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onApprove(prop.proposal_id)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-clinical-primary px-3 text-xs font-bold text-white hover:bg-clinical-primaryHover disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Approve Transfer</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onReject(prop.proposal_id)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Dismiss</span>
                </button>
                <button
                  type="button"
                  onClick={() => onInspect(prop.proposal_id)}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  Inspect AI Rationale
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
