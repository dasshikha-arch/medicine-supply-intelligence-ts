/**
 * Intelligent procurement planning using standard Reorder Point (ROP) logic.
 * @module domain/procurement
 */

import { TARGET_COVERAGE_DAYS } from "../shared/constants.js";
import type {
  Medicine,
  ProcurementRecommendation,
  ProcurementStatus,
  StockForecast,
  TransferProposal,
} from "../shared/schemas.js";

// --- ROP & Warning Helpers ---

/** Calculate safety stock units and reorder point units using standard ROP formula. */
export function calculateReorderPoint(
  dailyBurnRate: number,
  leadTimeDays: number,
  safetyStockDays: number
): readonly [number, number] {
  const safetyStock = Math.ceil(dailyBurnRate * safetyStockDays);
  const leadTimeDemand = Math.ceil(dailyBurnRate * leadTimeDays);
  return [safetyStock, leadTimeDemand + safetyStock];
}

/** Build a clear lead-time warning for procurement planners. */
function buildLeadTimeWarning(
  forecast: StockForecast,
  medicine: Medicine,
  status: ProcurementStatus
): string {
  if (status === "solved_via_redistribution") {
    return (
      `Internal transfer resolves shortage before ${medicine.supplier_lead_time_days}-day ` +
      "supplier lead time; no external PO required."
    );
  }

  if (forecast.days_remaining < medicine.supplier_lead_time_days) {
    return (
      `URGENT: Runs out in ${forecast.days_remaining}d, faster than the ` +
      `${medicine.supplier_lead_time_days}d supplier lead time. Expedite emergency order.`
    );
  }

  return (
    `Stock below ROP; place standard PO now to arrive within ` +
    `${medicine.supplier_lead_time_days}d lead time.`
  );
}

/** Sum incoming transfer units keyed by destination "FAC:MED". */
function indexIncomingTransfers(proposals: readonly TransferProposal[]): Map<string, number> {
  const incomingMap = new Map<string, number>();

  for (const prop of proposals) {
    const key = `${prop.dest_facility_id}:${prop.medicine_id}`;
    incomingMap.set(key, (incomingMap.get(key) ?? 0) + prop.quantity);
  }

  return incomingMap;
}

// --- Public Entry Point ---

/** Recommend external purchase orders only when internal redistribution cannot cover ROP. */
export function buildProcurementPlan(
  medicines: readonly Medicine[],
  forecasts: readonly StockForecast[],
  proposals: readonly TransferProposal[]
): ProcurementRecommendation[] {
  const medMap = new Map(medicines.map((m) => [m.medicine_id, m]));
  const incomingMap = indexIncomingTransfers(proposals);
  const plan: ProcurementRecommendation[] = [];

  for (const fc of forecasts) {
    const med = medMap.get(fc.medicine_id);
    if (!med) {
      continue;
    }

    const [safetyUnits, ropUnits] = calculateReorderPoint(
      fc.daily_burn_rate,
      med.supplier_lead_time_days,
      med.safety_stock_days
    );
    if (fc.current_stock > ropUnits) {
      continue;
    }

    const incoming = incomingMap.get(`${fc.facility_id}:${fc.medicine_id}`) ?? 0;
    const targetUnits = Math.max(ropUnits, Math.ceil(fc.daily_burn_rate * TARGET_COVERAGE_DAYS));
    const deficit = Math.max(0, targetUnits - (fc.current_stock + incoming));

    const status: ProcurementStatus =
      incoming > 0 && deficit === 0 ? "solved_via_redistribution" : "requires_external_procurement";
    const poUnits = status === "solved_via_redistribution" ? 0 : deficit;

    plan.push({
      facility_id: fc.facility_id,
      facility_name: fc.facility_name,
      medicine_id: med.medicine_id,
      medicine_name: med.name,
      current_stock: fc.current_stock,
      daily_burn_rate: fc.daily_burn_rate,
      supplier_lead_time_days: med.supplier_lead_time_days,
      safety_stock_units: safetyUnits,
      reorder_point_units: ropUnits,
      incoming_transfer_units: incoming,
      recommended_po_units: poUnits,
      estimated_po_cost_usd: Math.round(poUnits * med.unit_cost_usd * 100) / 100,
      status,
      lead_time_warning: buildLeadTimeWarning(fc, med, status),
    });
  }

  return plan.sort(
    (a, b) =>
      (a.status === "requires_external_procurement" ? 0 : 1) -
        (b.status === "requires_external_procurement" ? 0 : 1) ||
      b.recommended_po_units - a.recommended_po_units
  );
}
