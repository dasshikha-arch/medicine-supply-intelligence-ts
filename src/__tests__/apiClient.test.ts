/**
 * Unit tests for apiClient static-host fallback and HTTP error handling.
 * @module __tests__/apiClient.test
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyDemandSurge,
  approveTransfer,
  fetchDashboard,
  rejectTransfer,
  resetApiClientState,
  resetBaseline,
} from "../services/apiClient.js";

afterEach(() => {
  resetApiClientState();
  vi.restoreAllMocks();
});

describe("apiClient Static-Host Fallback & Error Handling", () => {
  it("falls back to the in-browser domain engine when hosted on static platforms", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("<html>404</html>", {
        status: 404,
        headers: { "content-type": "text/html" },
      })
    );

    const initial = await fetchDashboard();
    expect(initial.facilities.length).toBe(3);

    const surged = await applyDemandSurge({
      facility_id: "FAC-A",
      medicine_id: "MED-X",
      multiplier: 2.0,
    });
    expect(surged.surge.multiplier).toBe(2.0);

    const firstId = surged.transfer_proposals[0]?.proposal_id ?? "";
    const approved = await approveTransfer(firstId);
    expect(approved.kpis.approved_transfers_count).toBe(1);

    const nextId = approved.transfer_proposals[0]?.proposal_id;
    if (nextId) {
      const rejected = await rejectTransfer(nextId);
      expect(rejected.transfer_proposals.some((p) => p.proposal_id === nextId)).toBe(false);
    }

    const reset = await resetBaseline();
    expect(reset.kpis.approved_transfers_count).toBe(0);
  });

  it("propagates structured API error messages from live JSON error responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "Operator authorization required" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      })
    );

    await expect(fetchDashboard()).rejects.toThrow("Operator authorization required");
  });
});
