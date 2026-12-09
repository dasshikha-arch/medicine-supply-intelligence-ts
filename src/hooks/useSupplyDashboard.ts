/**
 * Custom React hook managing dashboard state, targeted selection, mutations, and toasts.
 * @module hooks/useSupplyDashboard
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  applyDemandSurge,
  approveTransfer,
  fetchDashboard,
  rejectTransfer,
  resetBaseline,
} from "../services/apiClient.js";
import { TOAST_DURATION_MS } from "../shared/constants.js";
import type { DashboardSnapshot, SurgeRequest } from "../shared/schemas.js";

/** Return contract exposed by useSupplyDashboard. */
export interface SupplyDashboardController {
  readonly snapshot: DashboardSnapshot | null;
  readonly selectedCellKey: string;
  readonly selectedExplanationKey: string;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly toast: string | null;
  readonly selectCell: (cellKey: string) => void;
  readonly selectExplanation: (targetId: string) => void;
  readonly onApprove: (proposalId: string) => void;
  readonly onReject: (proposalId: string) => void;
  readonly onSurge: (payload: SurgeRequest) => void;
  readonly onReset: () => void;
  readonly onRetry: () => void;
}

/** Manage real-time supply intelligence state, error recovery, and toast notifications. */
export function useSupplyDashboard(): SupplyDashboardController {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [selectedCellKey, setSelectedCellKey] = useState<string>("FAC-A:MED-X");
  const [selectedExplanationKey, setSelectedExplanationKey] = useState<string>("FAC-A:MED-X");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Remember the most recent action so the Retry button can replay it cleanly.
  const lastActionRef = useRef<(() => void) | null>(null);

  // --- Toast & Async Action Runner ---

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(
      () => setToast((current) => (current === message ? null : current)),
      TOAST_DURATION_MS
    );
  }, []);

  const execute = useCallback(
    async (action: () => Promise<DashboardSnapshot>, toastMessage?: string) => {
      lastActionRef.current = () => {
        void execute(action, toastMessage);
      };

      setError(null);
      setIsLoading(true);

      try {
        const next = await action();
        setSnapshot(next);
        if (toastMessage) {
          showToast(toastMessage);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError(err instanceof Error ? err.message : "Unable to load supply intelligence data.");
      } finally {
        setIsLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void execute(fetchDashboard);
  }, [execute]);

  // --- Selection & Mutation Handlers ---

  const selectCell = useCallback((cellKey: string) => {
    setSelectedCellKey(cellKey);
    setSelectedExplanationKey(cellKey);
  }, []);

  const selectExplanation = useCallback((targetId: string) => {
    setSelectedExplanationKey(targetId);
  }, []);

  const onApprove = useCallback(
    (id: string) => {
      void execute(() => approveTransfer(id), "Transfer approved and inventory recalculated.");
    },
    [execute]
  );

  const onReject = useCallback(
    (id: string) => {
      void execute(() => rejectTransfer(id), "Transfer proposal dismissed.");
    },
    [execute]
  );

  const onSurge = useCallback(
    (payload: SurgeRequest) => {
      const key = `${payload.facility_id}:${payload.medicine_id}`;
      setSelectedCellKey(key);
      setSelectedExplanationKey(key);
      void execute(
        () => applyDemandSurge(payload),
        `Demand surge (${payload.multiplier}x) applied.`
      );
    },
    [execute]
  );

  const onReset = useCallback(() => {
    void execute(resetBaseline, "Simulation reset to baseline scenario.");
  }, [execute]);

  const onRetry = useCallback(() => {
    lastActionRef.current?.();
  }, []);

  return {
    snapshot,
    selectedCellKey,
    selectedExplanationKey,
    isLoading,
    error,
    toast,
    selectCell,
    selectExplanation,
    onApprove,
    onReject,
    onSurge,
    onReset,
    onRetry,
  };
}
