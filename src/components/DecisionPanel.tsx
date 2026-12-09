/**
 * Dedicated AI Decision Intelligence explainability panel.
 * @module components/DecisionPanel
 */

import { Sparkles } from "lucide-react";
import type { DecisionExplanation } from "../shared/schemas.js";

/** Props accepted by DecisionPanel. */
export interface DecisionPanelProps {
  readonly explanation: DecisionExplanation | undefined;
}

/** Render plain-English AI Decision Intelligence breakdown for selected alert or transfer. */
export function DecisionPanel({ explanation }: DecisionPanelProps): JSX.Element {
  return (
    <aside
      aria-labelledby="ai-panel-heading"
      className="rounded-xl border border-slate-300 bg-white p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 id="ai-panel-heading" className="flex items-center gap-2 text-lg font-bold">
            <Sparkles className="h-5 w-5 text-clinical-primary" aria-hidden="true" />
            <span>AI Decision Intelligence</span>
          </h2>
          <p className="text-xs text-slate-600">Plain-English supply-chain explainability layer</p>
        </div>
        <span
          className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-900"
        >
          {explanation?.source === "external_llm" ? "AI ENHANCED" : "ENGINE VERIFIED"}
        </span>
      </div>

      {!explanation ? (
        <p className="text-sm text-slate-600">
          Select an inventory matrix cell or transfer proposal to inspect its AI rationale.
        </p>
      ) : (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-clinical-primary">{explanation.headline}</h3>
          <dl className="space-y-2.5">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <dt className="text-xs font-bold uppercase text-slate-600">Why Risk Is Occurring</dt>
              <dd className="mt-1 text-sm text-slate-900">{explanation.why_occurring}</dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <dt className="text-xs font-bold uppercase text-slate-600">
                Affected Facilities &amp; Patients
              </dt>
              <dd className="mt-1 text-sm text-slate-900">{explanation.affected_scope}</dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <dt className="text-xs font-bold uppercase text-slate-600">Recommended Action</dt>
              <dd className="mt-1 text-sm text-slate-900">{explanation.recommended_action}</dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <dt className="text-xs font-bold uppercase text-slate-600">
                Expected Supply-Chain Impact
              </dt>
              <dd className="mt-1 text-sm text-slate-900">{explanation.expected_impact}</dd>
            </div>
          </dl>
        </div>
      )}
    </aside>
  );
}
