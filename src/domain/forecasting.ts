/**
 * Predictive stockout intelligence using weighted moving average burn rates.
 * @module domain/forecasting
 */

import {
  CRITICAL_DAYS_THRESHOLD,
  FORECAST_HORIZON_DAYS,
  MAX_DAYS_FALLBACK,
  MIN_BURN_RATE,
  PRIOR_WEIGHT,
  RECENT_WEIGHT,
  RECENT_WINDOW_DAYS,
  WARNING_DAYS_THRESHOLD,
} from "../shared/constants.js";
import type {
  Facility,
  InventoryBatch,
  Medicine,
  RiskTier,
  StockForecast,
} from "../shared/schemas.js";

/** Burn rate summary computed from a 30-day consumption history. */
export interface BurnMetrics {
  readonly dailyBurnRate: number;
  readonly recent7dAvg: number;
  readonly prior23dAvg: number;
  readonly surgePct: number;
}

// --- Math & Date Utilities ---

/** Round a number to a fixed decimal precision. */
function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Add whole days to an ISO-8601 date string. */
function addDaysIso(baseIso: string, days: number): string {
  const date = new Date(`${baseIso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + Math.round(days));
  return date.toISOString().slice(0, 10);
}

// --- Burn Rate & Risk Classification ---

/** Calculate weighted burn rate (60% recent 7d / 40% prior 23d) and surge percent. */
export function calculateBurnMetrics(history: readonly number[]): BurnMetrics {
  if (history.length === 0) {
    return {
      dailyBurnRate: MIN_BURN_RATE,
      recent7dAvg: MIN_BURN_RATE,
      prior23dAvg: MIN_BURN_RATE,
      surgePct: 0,
    };
  }

  const recent = history.slice(-RECENT_WINDOW_DAYS);
  const prior =
    history.length > RECENT_WINDOW_DAYS ? history.slice(0, -RECENT_WINDOW_DAYS) : recent;

  const recentAvg = recent.reduce((acc, v) => acc + v, 0) / recent.length;
  const priorAvg = prior.reduce((acc, v) => acc + v, 0) / prior.length;

  const weighted = Math.max(MIN_BURN_RATE, RECENT_WEIGHT * recentAvg + PRIOR_WEIGHT * priorAvg);
  const surgePct = priorAvg > 0 ? ((recentAvg - priorAvg) / priorAvg) * 100 : 0;

  return {
    dailyBurnRate: roundTo(weighted, 2),
    recent7dAvg: roundTo(recentAvg, 2),
    prior23dAvg: roundTo(priorAvg, 2),
    surgePct: roundTo(surgePct, 1),
  };
}

/** Classify days of inventory remaining into critical (<5d), warning (5-14d), or healthy. */
export function classifyRiskTier(daysRemaining: number): RiskTier {
  if (daysRemaining < CRITICAL_DAYS_THRESHOLD) {
    return "critical";
  }

  if (daysRemaining <= WARNING_DAYS_THRESHOLD) {
    return "warning";
  }

  return "healthy";
}

/** Project remaining stock levels over the next N days at the current burn rate. */
export function projectInventoryCurve(
  currentStock: number,
  burnRate: number,
  days: number = FORECAST_HORIZON_DAYS
): number[] {
  const curve: number[] = [];

  for (let step = 1; step <= days; step += 1) {
    curve.push(roundTo(Math.max(0, currentStock - burnRate * step), 1));
  }

  return curve;
}

/** Apply a demand surge multiplier to the most recent 7 days of consumption. */
export function applySurgeToHistory(
  history: readonly number[],
  multiplier: number
): readonly number[] {
  if (multiplier <= 1.0 || history.length === 0) {
    return history;
  }

  const cutoff = Math.max(0, history.length - RECENT_WINDOW_DAYS);
  const prior = history.slice(0, cutoff);
  const boosted = history.slice(cutoff).map((val) => roundTo(val * multiplier, 2));

  return [...prior, ...boosted];
}

// --- Public Entry Point ---

/** Aggregate batch quantities per "FAC:MED" key in O(B) time. */
function aggregateStockByPair(batches: readonly InventoryBatch[]): Map<string, number> {
  const totals = new Map<string, number>();

  for (const batch of batches) {
    const key = `${batch.facility_id}:${batch.medicine_id}`;
    totals.set(key, (totals.get(key) ?? 0) + batch.quantity);
  }

  return totals;
}

/** Build a single StockForecast record for one facility and medicine pair. */
function buildSingleForecast(
  facility: Facility,
  medicine: Medicine,
  currentStock: number,
  history: readonly number[],
  referenceDateIso: string
): StockForecast {
  const burn = calculateBurnMetrics(history);
  const daysRemaining =
    burn.dailyBurnRate > 0 ? roundTo(currentStock / burn.dailyBurnRate, 1) : MAX_DAYS_FALLBACK;

  return {
    facility_id: facility.facility_id,
    facility_name: facility.name,
    medicine_id: medicine.medicine_id,
    medicine_name: medicine.name,
    current_stock: currentStock,
    daily_burn_rate: burn.dailyBurnRate,
    recent_7d_avg: burn.recent7dAvg,
    prior_23d_avg: burn.prior23dAvg,
    surge_pct: burn.surgePct,
    days_remaining: daysRemaining,
    risk_tier: classifyRiskTier(daysRemaining),
    projected_stockout_date: addDaysIso(referenceDateIso, daysRemaining),
    history_30d: [...history],
    forecast_14d: projectInventoryCurve(currentStock, burn.dailyBurnRate),
  };
}

/** Compute stock forecasts for every facility and medicine pair in linear time. */
export function buildAllForecasts(
  facilities: readonly Facility[],
  medicines: readonly Medicine[],
  batches: readonly InventoryBatch[],
  consumption: Readonly<Record<string, readonly number[]>>,
  referenceDateIso: string,
  surgeTarget: readonly [string, string, number] | null = null
): StockForecast[] {
  const stockTotals = aggregateStockByPair(batches);
  const forecasts: StockForecast[] = [];

  for (const facility of facilities) {
    for (const medicine of medicines) {
      const key = `${facility.facility_id}:${medicine.medicine_id}`;
      const baseHistory = consumption[key] ?? [MIN_BURN_RATE];

      const isSurged =
        surgeTarget !== null &&
        surgeTarget[0] === facility.facility_id &&
        surgeTarget[1] === medicine.medicine_id;

      const history = isSurged ? applySurgeToHistory(baseHistory, surgeTarget[2]) : baseHistory;
      const currentStock = stockTotals.get(key) ?? 0;

      forecasts.push(
        buildSingleForecast(facility, medicine, currentStock, history, referenceDateIso)
      );
    }
  }

  return forecasts;
}
