/**
 * Executive KPI Bar and Before vs. After transfer impact verification banner.
 * @module components/KpiBar
 */

import { Activity, AlertTriangle, ArrowLeftRight, ShieldCheck } from "lucide-react";
import type { KpiSummary, RecentImpact } from "../shared/schemas.js";

/** Props accepted by KpiBar. */
export interface KpiBarProps {
  readonly kpis: KpiSummary;
  readonly recentImpact: RecentImpact | null;
}

/** Render executive KPI summary cards and verified transfer impact banner. */
export function KpiBar({ kpis, recentImpact }: KpiBarProps): JSX.Element {
  return (
    <section aria-labelledby="kpi-heading" className="space-y-4">
      <h2 id="kpi-heading" className="sr-only">
        Executive Key Performance Indicators
      </h2>
      {recentImpact && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950"
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded bg-emerald-800 px-2 py-0.5 text-xs font-bold text-white">
              IMPACT VERIFIED
            </span>
            <strong className="text-sm">{recentImpact.summary}</strong>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold">
            <span>
              Stockout Risks: {recentImpact.before_active_risks} -&gt;{" "}
              {recentImpact.after_active_risks}
            </span>
            <span>
              At-Risk Expiry Units: {recentImpact.before_expiry_units} -&gt;{" "}
              {recentImpact.after_expiry_units}
            </span>
            <span>
              Recipient Coverage: {recentImpact.recipient_pre_days}d -&gt;{" "}
              {recentImpact.recipient_post_days}d
            </span>
            <span>Waste Value Saved: ${recentImpact.cost_saved_usd.toFixed(2)}</span>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article
          className="rounded-xl border border-slate-300 border-t-4 border-t-red-700 bg-white p-4"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Active Stockout Risks</span>
            <AlertTriangle className="h-4 w-4 text-red-700" aria-hidden="true" />
          </div>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {kpis.active_stockout_risks}
          </p>
          <p className="text-xs text-slate-600">
            {kpis.critical_count} Critical, {kpis.warning_count} Warning
          </p>
        </article>
        <article
          className="rounded-xl border border-slate-300 border-t-4 border-t-amber-700 bg-white p-4"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Units at Risk of Expiry</span>
            <Activity className="h-4 w-4 text-amber-700" aria-hidden="true" />
          </div>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {kpis.units_at_risk_of_expiry}
          </p>
          <p className="text-xs text-slate-600">
            ${kpis.value_at_risk_usd.toFixed(2)} value at risk
          </p>
        </article>
        <article
          className="rounded-xl border border-slate-300 border-t-4 border-t-blue-800 bg-white p-4"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Pending Transfer Proposals</span>
            <ArrowLeftRight className="h-4 w-4 text-blue-800" aria-hidden="true" />
          </div>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {kpis.pending_transfer_proposals}
          </p>
          <p className="text-xs text-slate-600">{kpis.approved_transfers_count} approved</p>
        </article>
        <article
          className="rounded-xl border border-slate-300 border-t-4 border-t-emerald-800 bg-white p-4"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Estimated Cost Saved</span>
            <ShieldCheck className="h-4 w-4 text-emerald-800" aria-hidden="true" />
          </div>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            ${kpis.estimated_cost_saved_usd.toFixed(2)}
          </p>
          <p className="text-xs text-slate-600">Near-expiry waste prevented</p>
        </article>
      </div>
    </section>
  );
}
