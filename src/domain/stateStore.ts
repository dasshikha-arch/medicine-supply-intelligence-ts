/**
 * In-memory simulation state store with O(1) snapshot memoization.
 * @module domain/stateStore
 */

import { BASELINE_DATE_ISO } from "../shared/constants.js";
import { NotFoundError, ValidationError } from "../shared/errors.js";
import type {
  DashboardSnapshot,
  InventoryBatch,
  RecentImpact,
  SurgeState,
  TransferProposal,
} from "../shared/schemas.js";
import {
  BASELINE_FACILITIES,
  BASELINE_MEDICINES,
  getBaselineBatches,
  getBaselineConsumption,
} from "./data.js";
import { computeDashboardState } from "./engine.js";

const VALID_FACILITIES = new Set(BASELINE_FACILITIES.map((f) => f.facility_id));
const VALID_MEDICINES = new Set(BASELINE_MEDICINES.map((m) => m.medicine_id));

/** Build a Before vs. After impact summary for an approved redistribution transfer. */
function buildRecentImpact(
  target: TransferProposal,
  before: DashboardSnapshot,
  after: DashboardSnapshot
): RecentImpact {
  return {
    proposal_id: target.proposal_id,
    summary:
      `Transferred ${target.quantity} units of ${target.medicine_name} ` +
      `(Batch ${target.batch_id}) from ${target.source_facility_name} ` +
      `to ${target.dest_facility_name}.`,
    before_active_risks: before.kpis.active_stockout_risks,
    after_active_risks: after.kpis.active_stockout_risks,
    before_expiry_units: before.kpis.units_at_risk_of_expiry,
    after_expiry_units: after.kpis.units_at_risk_of_expiry,
    recipient_pre_days: target.recipient_pre_days,
    recipient_post_days: target.recipient_post_days,
    cost_saved_usd: target.cost_saved_usd,
  };
}

/** Manages mutable inventory batches, approvals, surge state, and memoized snapshots. */
export class SupplyStateStore {
  private batches: InventoryBatch[] = getBaselineBatches();
  private readonly consumption = getBaselineConsumption();
  private readonly rejectedIds = new Set<string>();
  private approvedCount = 0;
  private costSavedUsd = 0;
  private surge: SurgeState = { facility_id: "", medicine_id: "", multiplier: 1.0 };
  private recentImpact: RecentImpact | null = null;

  private cachedSnapshot: DashboardSnapshot | null = null;
  private cachedProposals: ReadonlyMap<string, TransferProposal> = new Map();
  private computeCountValue = 0;

  // --- Cache Management ---

  /** Return count of domain recomputations performed (for cache verification). */
  public get computeCount(): number {
    return this.computeCountValue;
  }

  /** Clear memoized snapshot after any state mutation. */
  private invalidate(): void {
    this.cachedSnapshot = null;
    this.cachedProposals = new Map();
  }

  /** Ensure snapshot and typed proposal index are computed once per state version. */
  private ensureComputed(): readonly [DashboardSnapshot, ReadonlyMap<string, TransferProposal>] {
    if (this.cachedSnapshot) {
      return [this.cachedSnapshot, this.cachedProposals];
    }

    const computed = computeDashboardState(
      BASELINE_FACILITIES,
      BASELINE_MEDICINES,
      this.batches,
      this.consumption,
      BASELINE_DATE_ISO,
      this.rejectedIds,
      this.approvedCount,
      this.costSavedUsd,
      this.surge,
      this.recentImpact
    );

    this.cachedSnapshot = computed.snapshot;
    this.cachedProposals = computed.proposalIndex;
    this.computeCountValue += 1;

    return [computed.snapshot, computed.proposalIndex];
  }

  /** Return the memoized dashboard snapshot in O(1) time. */
  public getSnapshot(): DashboardSnapshot {
    return this.ensureComputed()[0];
  }

  // --- Inventory & Simulation Mutations ---

  /** Deduct donor batch quantity and credit recipient with a new transfer batch. */
  private applyBatchMove(target: TransferProposal): void {
    let movedExpiry = "";
    const updated: InventoryBatch[] = [];

    for (const batch of this.batches) {
      const isDonorBatch =
        batch.batch_id === target.batch_id && batch.facility_id === target.source_facility_id;

      if (isDonorBatch) {
        movedExpiry = batch.expiry_date;
        const remaining = batch.quantity - target.quantity;
        if (remaining > 0) {
          updated.push({ ...batch, quantity: remaining });
        }
      } else {
        updated.push(batch);
      }
    }

    if (!movedExpiry) {
      throw new NotFoundError(`Batch ${target.batch_id} not found at ${target.source_facility_id}`);
    }

    updated.push({
      batch_id: `${target.batch_id}-TX${this.approvedCount + 1}`,
      facility_id: target.dest_facility_id,
      medicine_id: target.medicine_id,
      quantity: target.quantity,
      expiry_date: movedExpiry,
    });

    this.batches = updated;
  }

  /** Approve a pending transfer proposal and record verified Before vs. After impact. */
  public approveTransfer(proposalId: string): DashboardSnapshot {
    const [before, proposals] = this.ensureComputed();
    const target = proposals.get(proposalId);
    if (!target) {
      throw new NotFoundError(`Transfer proposal '${proposalId}' not found`);
    }

    this.applyBatchMove(target);
    this.approvedCount += 1;
    this.costSavedUsd = Math.round((this.costSavedUsd + target.cost_saved_usd) * 100) / 100;
    this.invalidate();

    const [after] = this.ensureComputed();
    this.recentImpact = buildRecentImpact(target, before, after);
    this.invalidate();

    return this.getSnapshot();
  }

  /** Dismiss a pending transfer proposal so it is removed from the queue. */
  public rejectTransfer(proposalId: string): DashboardSnapshot {
    const [, proposals] = this.ensureComputed();
    if (!proposals.has(proposalId)) {
      throw new NotFoundError(`Transfer proposal '${proposalId}' not found`);
    }

    this.rejectedIds.add(proposalId);
    this.invalidate();

    return this.getSnapshot();
  }

  /** Apply a demand surge multiplier to a validated facility-medicine pair. */
  public simulateSurge(
    facilityId: string,
    medicineId: string,
    multiplier: number
  ): DashboardSnapshot {
    if (!VALID_FACILITIES.has(facilityId)) {
      throw new ValidationError(`Unknown facility_id: ${facilityId}`);
    }
    if (!VALID_MEDICINES.has(medicineId)) {
      throw new ValidationError(`Unknown medicine_id: ${medicineId}`);
    }

    this.surge = {
      facility_id: facilityId,
      medicine_id: medicineId,
      multiplier: Math.round(multiplier * 100) / 100,
    };

    this.invalidate();
    return this.getSnapshot();
  }

  /** Restore the simulation to the initial baseline scenario. */
  public reset(): DashboardSnapshot {
    this.batches = getBaselineBatches();
    this.rejectedIds.clear();
    this.approvedCount = 0;
    this.costSavedUsd = 0;
    this.surge = { facility_id: "", medicine_id: "", multiplier: 1.0 };
    this.recentImpact = null;

    this.invalidate();
    return this.getSnapshot();
  }
}
