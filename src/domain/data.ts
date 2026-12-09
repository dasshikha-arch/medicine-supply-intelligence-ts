/**
 * Deterministic 30-day simulated healthcare dataset matching the mandatory baseline scenario.
 * @module domain/data
 */

import { BASELINE_DATE_ISO } from "../shared/constants.js";
import type { Facility, InventoryBatch, Medicine } from "../shared/schemas.js";

/** Return an ISO date string offset from BASELINE_DATE_ISO by the given days. */
function offsetIso(days: number): string {
  const base = new Date(`${BASELINE_DATE_ISO}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/** Combine 23 prior-day consumption values and 7 recent-day values into a 30-day history. */
function buildSeries(priorValue: number, recentValues: readonly number[]): readonly number[] {
  return [...Array.from({ length: 23 }, () => priorValue), ...recentValues];
}

/** Mandatory three regional healthcare facilities. */
export const BASELINE_FACILITIES: readonly Facility[] = [
  {
    facility_id: "FAC-A",
    name: "Facility A",
    region: "North District Health Center",
    latitude: 26.95,
    longitude: 80.95,
    cold_chain_capable: true,
    catchment_population: 18500,
  },
  {
    facility_id: "FAC-B",
    name: "Facility B",
    region: "Regional Referral Hospital",
    latitude: 26.85,
    longitude: 80.95,
    cold_chain_capable: true,
    catchment_population: 42000,
  },
  {
    facility_id: "FAC-C",
    name: "Facility C",
    region: "East Community Clinic",
    latitude: 26.85,
    longitude: 81.18,
    cold_chain_capable: true,
    catchment_population: 12400,
  },
];

/** Mandatory three essential medicines with realistic cold-chain and lead-time parameters. */
export const BASELINE_MEDICINES: readonly Medicine[] = [
  {
    medicine_id: "MED-X",
    name: "Medicine X",
    generic_name: "Ceftriaxone 1g IV (Antibiotic)",
    unit_cost_usd: 18.5,
    requires_cold_chain: true,
    supplier_lead_time_days: 7,
    safety_stock_days: 14,
  },
  {
    medicine_id: "MED-Y",
    name: "Medicine Y",
    generic_name: "Insulin Glargine 100 IU/mL",
    unit_cost_usd: 24.0,
    requires_cold_chain: true,
    supplier_lead_time_days: 10,
    safety_stock_days: 14,
  },
  {
    medicine_id: "MED-Z",
    name: "Medicine Z",
    generic_name: "Artemether-Lumefantrine (ACT)",
    unit_cost_usd: 12.0,
    requires_cold_chain: false,
    supplier_lead_time_days: 12,
    safety_stock_days: 14,
  },
];

const BASELINE_BATCHES: readonly InventoryBatch[] = [
  { batch_id: "A-101", facility_id: "FAC-A", medicine_id: "MED-X", quantity: 5,
    expiry_date: offsetIso(95) },
  { batch_id: "B-402", facility_id: "FAC-B", medicine_id: "MED-X", quantity: 40,
    expiry_date: offsetIso(25) },
  { batch_id: "B-419", facility_id: "FAC-B", medicine_id: "MED-X", quantity: 60,
    expiry_date: offsetIso(180) },
  { batch_id: "C-108", facility_id: "FAC-C", medicine_id: "MED-X", quantity: 20,
    expiry_date: offsetIso(120) },
  { batch_id: "A-205", facility_id: "FAC-A", medicine_id: "MED-Y", quantity: 30,
    expiry_date: offsetIso(35) },
  { batch_id: "A-218", facility_id: "FAC-A", medicine_id: "MED-Y", quantity: 50,
    expiry_date: offsetIso(160) },
  { batch_id: "B-211", facility_id: "FAC-B", medicine_id: "MED-Y", quantity: 10,
    expiry_date: offsetIso(90) },
  { batch_id: "C-204", facility_id: "FAC-C", medicine_id: "MED-Y", quantity: 15,
    expiry_date: offsetIso(75) },
  { batch_id: "A-301", facility_id: "FAC-A", medicine_id: "MED-Z", quantity: 20,
    expiry_date: offsetIso(110) },
  { batch_id: "B-309", facility_id: "FAC-B", medicine_id: "MED-Z", quantity: 15,
    expiry_date: offsetIso(85) },
  { batch_id: "C-315", facility_id: "FAC-C", medicine_id: "MED-Z", quantity: 45,
    expiry_date: offsetIso(28) },
  { batch_id: "C-322", facility_id: "FAC-C", medicine_id: "MED-Z", quantity: 75,
    expiry_date: offsetIso(200) },
];

const BASELINE_CONSUMPTION: Readonly<Record<string, readonly number[]>> = {
  "FAC-A:MED-X": buildSeries(1.0, [1.3, 1.4, 1.4, 1.4, 1.5, 1.5, 1.44]),
  "FAC-B:MED-X": buildSeries(1.0, [1.0, 1.1, 0.9, 1.0, 1.0, 1.0, 1.0]),
  "FAC-C:MED-X": buildSeries(1.0, [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]),
  "FAC-A:MED-Y": buildSeries(1.5, [1.5, 1.4, 1.6, 1.5, 1.5, 1.5, 1.5]),
  "FAC-B:MED-Y": buildSeries(2.0, [2.6, 2.7, 2.8, 2.8, 2.9, 3.0, 3.0]),
  "FAC-C:MED-Y": buildSeries(1.4, [1.5, 1.5, 1.6, 1.6, 1.6, 1.6, 1.6]),
  "FAC-A:MED-Z": buildSeries(1.9, [2.0, 2.0, 2.1, 2.1, 2.1, 2.1, 2.1]),
  "FAC-B:MED-Z": buildSeries(1.9, [2.0, 2.0, 2.0, 2.1, 2.1, 2.1, 2.2]),
  "FAC-C:MED-Z": buildSeries(1.2, [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2]),
};

/** Return a mutable clone of baseline inventory batches. */
export function getBaselineBatches(): InventoryBatch[] {
  return BASELINE_BATCHES.map((batch) => ({ ...batch }));
}

/** Return the baseline 30-day consumption histories keyed by "FAC:MED". */
export function getBaselineConsumption(): Readonly<Record<string, readonly number[]>> {
  return BASELINE_CONSUMPTION;
}
