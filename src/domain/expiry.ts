/**
 * Medicine expiry intelligence using First-Expired, First-Out (FEFO) logic.
 * @module domain/expiry
 */

import {
  DISPOSAL_EXPIRY_DAYS,
  MIN_BURN_RATE,
  PRIORITIZE_EXPIRY_DAYS,
} from "../shared/constants.js";
import type {
  ExpiryAction,
  ExpiryRiskItem,
  Facility,
  InventoryBatch,
  Medicine,
  StockForecast,
} from "../shared/schemas.js";

const MS_PER_DAY = 86400000;

// --- Date & Policy Helpers ---

/** Compute whole calendar days between two ISO-8601 date strings. */
function diffDays(targetIso: string, baseIso: string): number {
  const target = Date.parse(`${targetIso}T00:00:00Z`);
  const base = Date.parse(`${baseIso}T00:00:00Z`);
  return Math.round((target - base) / MS_PER_DAY);
}

/** Choose recommended expiry mitigation action and clinical rationale. */
function selectExpiryAction(
  daysUntilExpiry: number,
  atRiskUnits: number,
  hasShortagePeer: boolean
): readonly [ExpiryAction, string] {
  if (daysUntilExpiry <= DISPOSAL_EXPIRY_DAYS) {
    return [
      "flag_disposal",
      "Expires within 5 days; quarantine and flag remaining stock for safe disposal.",
    ];
  }

  if (atRiskUnits > 0 && hasShortagePeer) {
    return [
      "redistribute",
      "Projected to expire before local depletion; redistribute to high-demand peer.",
    ];
  }

  if (atRiskUnits > 0) {
    return [
      "prioritize_dispensing",
      "Exceeds local burn capacity before expiry; prioritize FEFO dispensing immediately.",
    ];
  }

  return [
    "prioritize_dispensing",
    "Approaching expiry window; keep at front of FEFO dispensing queue.",
  ];
}

// --- Batch Evaluation ---

/** Evaluate FEFO depletion and expiry risk across sorted batches for one facility-medicine pair. */
function evaluatePairBatches(
  pairBatches: readonly InventoryBatch[],
  facility: Facility,
  medicine: Medicine,
  burnRate: number,
  referenceDateIso: string,
  hasShortagePeer: boolean
): ExpiryRiskItem[] {
  const items: ExpiryRiskItem[] = [];
  let cumulativeUnits = 0;

  // Sort earliest-expiring batches first to model strict FEFO dispensing.
  const ordered = [...pairBatches].sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));

  for (const batch of ordered) {
    if (batch.quantity <= 0) {
      continue;
    }

    const daysLeft = diffDays(batch.expiry_date, referenceDateIso);
    const consumable = Math.max(0, daysLeft * burnRate);
    const availableForBatch = Math.max(0, consumable - cumulativeUnits);
    const atRisk = Math.max(0, batch.quantity - Math.floor(availableForBatch));

    cumulativeUnits += batch.quantity;

    if (atRisk <= 0 && daysLeft > PRIORITIZE_EXPIRY_DAYS) {
      continue;
    }

    const [action, rationale] = selectExpiryAction(daysLeft, atRisk, hasShortagePeer);
    const safeRate = Math.max(burnRate, MIN_BURN_RATE);
    const depletionDays = Math.round((cumulativeUnits / safeRate) * 10) / 10;

    items.push({
      batch_id: batch.batch_id,
      facility_id: facility.facility_id,
      facility_name: facility.name,
      medicine_id: medicine.medicine_id,
      medicine_name: medicine.name,
      quantity: batch.quantity,
      expiry_date: batch.expiry_date,
      days_until_expiry: daysLeft,
      projected_depletion_days: depletionDays,
      at_risk_units: atRisk,
      value_at_risk_usd: Math.round(atRisk * medicine.unit_cost_usd * 100) / 100,
      recommended_action: action,
      rationale,
    });
  }

  return items;
}

// --- Public Entry Point ---

/** Group inventory batches by "FAC:MED" key for linear-time evaluation. */
function groupBatchesByPair(batches: readonly InventoryBatch[]): Map<string, InventoryBatch[]> {
  const grouped = new Map<string, InventoryBatch[]>();

  for (const batch of batches) {
    const key = `${batch.facility_id}:${batch.medicine_id}`;
    const list = grouped.get(key) ?? [];
    list.push(batch);
    grouped.set(key, list);
  }

  return grouped;
}

/** Build the FEFO expiry risk watchlist across all facilities and medicines. */
export function buildExpiryWatchlist(
  facilities: readonly Facility[],
  medicines: readonly Medicine[],
  batches: readonly InventoryBatch[],
  forecasts: readonly StockForecast[],
  referenceDateIso: string
): ExpiryRiskItem[] {
  const facMap = new Map(facilities.map((f) => [f.facility_id, f]));
  const medMap = new Map(medicines.map((m) => [m.medicine_id, m]));
  const burnMap = new Map(
    forecasts.map((fc) => [`${fc.facility_id}:${fc.medicine_id}`, fc.daily_burn_rate])
  );
  const shortageMeds = new Set(
    forecasts.filter((fc) => fc.risk_tier !== "healthy").map((fc) => fc.medicine_id)
  );

  const grouped = groupBatchesByPair(batches);
  const watchlist: ExpiryRiskItem[] = [];

  for (const [key, pair] of grouped.entries()) {
    const [facId, medId] = key.split(":");
    const fac = facId ? facMap.get(facId) : undefined;
    const med = medId ? medMap.get(medId) : undefined;
    if (!fac || !med) {
      continue;
    }

    const rate = burnMap.get(key) ?? MIN_BURN_RATE;
    const items = evaluatePairBatches(
      pair,
      fac,
      med,
      rate,
      referenceDateIso,
      shortageMeds.has(med.medicine_id)
    );
    watchlist.push(...items);
  }

  return watchlist.sort(
    (a, b) => a.days_until_expiry - b.days_until_expiry || b.at_risk_units - a.at_risk_units
  );
}
