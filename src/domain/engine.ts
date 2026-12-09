/**
 * Pure domain orchestrator composing all five supply-chain intelligence modules.
 * @module domain/engine
 */

import type {
  DashboardSnapshot,
  ExpiryRiskItem,
  Facility,
  InventoryBatch,
  KpiSummary,
  Medicine,
  RecentImpact,
  StockForecast,
  SurgeState,
  TransferProposal,
} from "../shared/schemas.js";
import { buildExpiryWatchlist } from "./expiry.js";
import { buildAllExplanations } from "./explainability.js";
import { buildAllForecasts } from "./forecasting.js";
import { buildProcurementPlan } from "./procurement.js";
import { generateTransferProposals } from "./redistribution.js";

/** Result returned by the pure domain engine. */
export interface ComputedDashboardState {
  readonly snapshot: DashboardSnapshot;
  readonly proposalIndex: ReadonlyMap<string, TransferProposal>;
}

/** Aggregate top-level KPI metrics from forecasts, expiry watchlist, and proposals. */
function buildKpiSummary(
  forecasts: readonly StockForecast[],
  expiryWatchlist: readonly ExpiryRiskItem[],
  proposals: readonly TransferProposal[],
  approvedCount: number,
  cumulativeCostSavedUsd: number
): KpiSummary {
  const criticalCount = forecasts.filter((f) => f.risk_tier === "critical").length;
  const warningCount = forecasts.filter((f) => f.risk_tier === "warning").length;

  const unitsAtRisk = expiryWatchlist.reduce((sum, item) => sum + item.at_risk_units, 0);
  const valueAtRisk =
    Math.round(expiryWatchlist.reduce((sum, item) => sum + item.value_at_risk_usd, 0) * 100) / 100;

  const pendingSavings = proposals.reduce((sum, p) => sum + p.cost_saved_usd, 0);
  const potentialSaved = Math.round((cumulativeCostSavedUsd + pendingSavings) * 100) / 100;

  return {
    active_stockout_risks: criticalCount + warningCount,
    critical_count: criticalCount,
    warning_count: warningCount,
    units_at_risk_of_expiry: unitsAtRisk,
    value_at_risk_usd: valueAtRisk,
    pending_transfer_proposals: proposals.length,
    approved_transfers_count: approvedCount,
    estimated_cost_saved_usd: potentialSaved,
  };
}

/** Compute the full dashboard snapshot and typed proposal lookup map. */
export function computeDashboardState(
  facilities: readonly Facility[],
  medicines: readonly Medicine[],
  batches: readonly InventoryBatch[],
  consumption: Readonly<Record<string, readonly number[]>>,
  referenceDateIso: string,
  rejectedIds: ReadonlySet<string>,
  approvedCount: number,
  cumulativeCostSavedUsd: number,
  surge: SurgeState,
  recentImpact: RecentImpact | null
): ComputedDashboardState {
  const surgeTarget: readonly [string, string, number] | null =
    surge.multiplier > 1.0 && surge.facility_id && surge.medicine_id
      ? [surge.facility_id, surge.medicine_id, surge.multiplier]
      : null;

  // Step 1: Predictive stockout forecasts
  const forecasts = buildAllForecasts(
    facilities,
    medicines,
    batches,
    consumption,
    referenceDateIso,
    surgeTarget
  );

  // Step 2: FEFO expiry risk watchlist
  const expiryWatchlist = buildExpiryWatchlist(
    facilities,
    medicines,
    batches,
    forecasts,
    referenceDateIso
  );

  // Step 3: Smart inter-facility redistribution proposals
  const proposals = generateTransferProposals(
    facilities,
    medicines,
    batches,
    forecasts,
    expiryWatchlist,
    rejectedIds
  );

  // Step 4: Reorder-point external procurement plan
  const procurementPlan = buildProcurementPlan(medicines, forecasts, proposals);

  // Step 5: Plain-English decision explainability layer
  const explanations = buildAllExplanations(
    facilities,
    medicines,
    forecasts,
    proposals,
    procurementPlan
  );

  const kpis = buildKpiSummary(
    forecasts,
    expiryWatchlist,
    proposals,
    approvedCount,
    cumulativeCostSavedUsd
  );

  return {
    snapshot: {
      baseline_date: referenceDateIso,
      kpis,
      surge: { ...surge },
      facilities: [...facilities],
      medicines: [...medicines],
      forecasts,
      batches: batches.filter((b) => b.quantity > 0),
      expiry_watchlist: expiryWatchlist,
      transfer_proposals: proposals,
      procurement_plan: procurementPlan,
      explanations,
      recent_impact: recentImpact,
    },
    proposalIndex: new Map(proposals.map((p) => [p.proposal_id, p])),
  };
}
