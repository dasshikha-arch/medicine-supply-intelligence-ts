/**
 * Allocation ledger and proposal construction for inter-facility redistribution.
 * Prevents donor over-allocation and double-counted expiry waste savings.
 * @module domain/redistributionLedger
 */

import { MIN_BURN_RATE, SAFETY_BUFFER_DAYS } from "../shared/constants.js";
import type {
  ExpiryRiskItem,
  Facility,
  InventoryBatch,
  Medicine,
  StockForecast,
  TransferProposal,
} from "../shared/schemas.js";
import { estimateEtaHours, haversineKm, isColdChainCompatible } from "./geoUtils.js";

/** Tracks remaining donor surplus, batch capacity, and at-risk expiry units. */
export interface AllocationLedger {
  readonly surplusRemaining: Map<string, number>;
  readonly batchRemaining: Map<string, number>;
  readonly expiryRiskRemaining: Map<string, number>;
}

/** Inputs required to construct a constraint-checked TransferProposal. */
export interface ProposalInputs {
  readonly donorFc: StockForecast;
  readonly recipFc: StockForecast;
  readonly donorFac: Facility;
  readonly recipFac: Facility;
  readonly medicine: Medicine;
  readonly batch: InventoryBatch;
  readonly qty: number;
  readonly wasteSaved: number;
}

/** Initialize mutable remaining-capacity maps for surplus, batches, and at-risk expiry units. */
export function createAllocationLedger(
  batches: readonly InventoryBatch[],
  forecasts: readonly StockForecast[],
  expiryWatchlist: readonly ExpiryRiskItem[]
): AllocationLedger {
  const surplusEntries = forecasts.map((fc): readonly [string, number] => {
    const bufferUnits = Math.ceil(fc.daily_burn_rate * SAFETY_BUFFER_DAYS);
    const surplus = Math.max(0, fc.current_stock - bufferUnits);
    return [`${fc.facility_id}:${fc.medicine_id}`, surplus];
  });

  return {
    surplusRemaining: new Map(surplusEntries),
    batchRemaining: new Map(batches.map((b) => [b.batch_id, b.quantity])),
    expiryRiskRemaining: new Map(expiryWatchlist.map((e) => [e.batch_id, e.at_risk_units])),
  };
}

/** Deduct allocated units from the ledger so subsequent proposals never double-allocate. */
export function applyLedgerAllocation(
  ledger: AllocationLedger,
  pairKey: string,
  batchId: string,
  qty: number,
  wasteSaved: number
): void {
  const currentSurplus = ledger.surplusRemaining.get(pairKey) ?? 0;
  const currentBatch = ledger.batchRemaining.get(batchId) ?? 0;

  ledger.surplusRemaining.set(pairKey, currentSurplus - qty);
  ledger.batchRemaining.set(batchId, currentBatch - qty);

  if (wasteSaved > 0) {
    const prevRisk = ledger.expiryRiskRemaining.get(batchId) ?? 0;
    ledger.expiryRiskRemaining.set(batchId, prevRisk - wasteSaved);
  }
}

/** Build a constraint-checked TransferProposal from matched donor and recipient inputs. */
export function buildTransferProposal(input: ProposalInputs): TransferProposal {
  const { donorFc, recipFc, donorFac, recipFac, medicine, batch, qty, wasteSaved } = input;

  const distance = haversineKm(donorFac, recipFac);
  const eta = estimateEtaHours(distance);
  const donorRate = Math.max(donorFc.daily_burn_rate, MIN_BURN_RATE);
  const recipRate = Math.max(recipFc.daily_burn_rate, MIN_BURN_RATE);

  const donorPost = Math.round(((donorFc.current_stock - qty) / donorRate) * 10) / 10;
  const recipPost = Math.round(((recipFc.current_stock + qty) / recipRate) * 10) / 10;
  const costSaved = Math.round(wasteSaved * medicine.unit_cost_usd * 100) / 100;

  return {
    proposal_id: `TX-${donorFac.facility_id}-${recipFac.facility_id}-${batch.batch_id}`,
    source_facility_id: donorFac.facility_id,
    source_facility_name: donorFac.name,
    dest_facility_id: recipFac.facility_id,
    dest_facility_name: recipFac.name,
    medicine_id: medicine.medicine_id,
    medicine_name: medicine.name,
    batch_id: batch.batch_id,
    quantity: qty,
    distance_km: distance,
    eta_hours: eta,
    cold_chain_ok: isColdChainCompatible(donorFac, recipFac, medicine),
    safety_stock_ok: donorPost >= SAFETY_BUFFER_DAYS,
    donor_post_transfer_days: donorPost,
    recipient_pre_days: recipFc.days_remaining,
    recipient_post_days: recipPost,
    expiry_waste_saved_units: wasteSaved,
    cost_saved_usd: costSaved,
    status: "pending",
    ai_rationale:
      `Move ${qty} units of ${medicine.name} (Batch ${batch.batch_id}, exp ${batch.expiry_date}) ` +
      `from ${donorFac.name} to ${recipFac.name} in ${eta}h, lifting coverage from ` +
      `${recipFc.days_remaining}d to ${recipPost}d while keeping ${donorPost}d donor buffer.`,
  };
}
