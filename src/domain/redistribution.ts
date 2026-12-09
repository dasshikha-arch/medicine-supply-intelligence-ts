/**
 * Smart resource redistribution engine prioritizing near-expiry surplus batches.
 * @module domain/redistribution
 */

import { TARGET_COVERAGE_DAYS } from "../shared/constants.js";
import type {
  ExpiryRiskItem,
  Facility,
  InventoryBatch,
  Medicine,
  StockForecast,
  TransferProposal,
} from "../shared/schemas.js";
import { estimateEtaHours, haversineKm, isColdChainCompatible } from "./geoUtils.js";
import {
  applyLedgerAllocation,
  buildTransferProposal,
  createAllocationLedger,
  type AllocationLedger,
} from "./redistributionLedger.js";

export { estimateEtaHours, haversineKm };

// --- Candidate Selection ---

/** Pick the earliest-expiring donor batch that still has unallocated units. */
function selectDonorBatch(
  donorId: string,
  medicineId: string,
  batches: readonly InventoryBatch[],
  batchRemaining: ReadonlyMap<string, number>
): InventoryBatch | null {
  const candidates = batches.filter(
    (b) =>
      b.facility_id === donorId &&
      b.medicine_id === medicineId &&
      (batchRemaining.get(b.batch_id) ?? 0) > 0
  );

  candidates.sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  return candidates[0] ?? null;
}

/** Rank feasible donors by earliest expiring batch first, then shortest distance. */
function rankDonors(
  donors: readonly StockForecast[],
  recipFac: Facility,
  facMap: ReadonlyMap<string, Facility>,
  medicine: Medicine,
  batches: readonly InventoryBatch[],
  batchRemaining: ReadonlyMap<string, number>
): Array<readonly [StockForecast, InventoryBatch]> {
  const ranked: Array<readonly [string, number, StockForecast, InventoryBatch]> = [];

  for (const donorFc of donors) {
    const donorFac = facMap.get(donorFc.facility_id);
    if (!donorFac || !isColdChainCompatible(donorFac, recipFac, medicine)) {
      continue;
    }

    const batch = selectDonorBatch(
      donorFc.facility_id,
      medicine.medicine_id,
      batches,
      batchRemaining
    );
    if (!batch) {
      continue;
    }

    ranked.push([batch.expiry_date, haversineKm(donorFac, recipFac), donorFc, batch]);
  }

  ranked.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
  return ranked.map((entry) => [entry[2], entry[3]]);
}

/** Match one shortage recipient to the highest-priority feasible donor batch. */
function matchRecipient(
  recipFc: StockForecast,
  donors: readonly StockForecast[],
  facMap: ReadonlyMap<string, Facility>,
  medicine: Medicine,
  batches: readonly InventoryBatch[],
  ledger: AllocationLedger,
  rejectedIds: ReadonlySet<string>
): TransferProposal | null {
  const recipFac = facMap.get(recipFc.facility_id);
  if (!recipFac) {
    return null;
  }

  const targetUnits = Math.ceil(recipFc.daily_burn_rate * TARGET_COVERAGE_DAYS);
  const needed = Math.max(1, targetUnits - recipFc.current_stock);
  const candidates = rankDonors(donors, recipFac, facMap, medicine, batches, ledger.batchRemaining);

  for (const [donorFc, batch] of candidates) {
    const donorFac = facMap.get(donorFc.facility_id);
    if (!donorFac) {
      continue;
    }

    const pairKey = `${donorFc.facility_id}:${medicine.medicine_id}`;
    const surplus = ledger.surplusRemaining.get(pairKey) ?? 0;
    const batchAvail = ledger.batchRemaining.get(batch.batch_id) ?? 0;
    const qty = Math.min(needed, surplus, batchAvail);
    if (qty <= 0) {
      continue;
    }

    const wasteSaved = Math.min(qty, ledger.expiryRiskRemaining.get(batch.batch_id) ?? 0);
    const prop = buildTransferProposal({
      donorFc,
      recipFc,
      donorFac,
      recipFac,
      medicine,
      batch,
      qty,
      wasteSaved,
    });

    if (rejectedIds.has(prop.proposal_id) || !prop.safety_stock_ok) {
      continue;
    }

    applyLedgerAllocation(ledger, pairKey, batch.batch_id, qty, wasteSaved);
    return prop;
  }

  return null;
}

// --- Public Entry Point ---

/** Sort shortage recipients with critical tiers first, then lowest days remaining. */
function sortShortageRecipients(forecasts: readonly StockForecast[]): StockForecast[] {
  return forecasts
    .filter((fc) => fc.risk_tier !== "healthy")
    .sort(
      (a, b) =>
        (a.risk_tier === "critical" ? 0 : 1) - (b.risk_tier === "critical" ? 0 : 1) ||
        a.days_remaining - b.days_remaining
    );
}

/** Generate prioritized transfer proposals without batch over-allocation. */
export function generateTransferProposals(
  facilities: readonly Facility[],
  medicines: readonly Medicine[],
  batches: readonly InventoryBatch[],
  forecasts: readonly StockForecast[],
  expiryWatchlist: readonly ExpiryRiskItem[],
  rejectedIds: ReadonlySet<string>
): TransferProposal[] {
  const facMap = new Map(facilities.map((f) => [f.facility_id, f]));
  const medMap = new Map(medicines.map((m) => [m.medicine_id, m]));
  const ledger = createAllocationLedger(batches, forecasts, expiryWatchlist);
  const recipients = sortShortageRecipients(forecasts);

  const proposals: TransferProposal[] = [];

  for (const recipFc of recipients) {
    const med = medMap.get(recipFc.medicine_id);
    if (!med) {
      continue;
    }

    const donors = forecasts.filter(
      (fc) =>
        fc.medicine_id === recipFc.medicine_id &&
        fc.facility_id !== recipFc.facility_id &&
        (ledger.surplusRemaining.get(`${fc.facility_id}:${fc.medicine_id}`) ?? 0) > 0
    );

    const proposal = matchRecipient(recipFc, donors, facMap, med, batches, ledger, rejectedIds);
    if (proposal) {
      proposals.push(proposal);
    }
  }

  return proposals;
}
