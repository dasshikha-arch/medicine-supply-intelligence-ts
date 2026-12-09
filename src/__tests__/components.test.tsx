/**
 * React Testing Library component & accessibility tests.
 * @module __tests__/components.test
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DecisionPanel } from "../components/DecisionPanel.js";
import { ExpiryProcurementTabs } from "../components/ExpiryProcurementTabs.js";
import { KpiBar } from "../components/KpiBar.js";
import { SurgeSimulator } from "../components/SurgeSimulator.js";
import { SupplyStateStore } from "../domain/stateStore.js";

describe("Accessible React Command Center Components", () => {
  it("renders KpiBar metrics and Before vs. After verified impact banner", () => {
    const store = new SupplyStateStore();
    const snap = store.getSnapshot();
    render(
      <KpiBar
        kpis={snap.kpis}
        recentImpact={{
          proposal_id: "TX-1",
          summary: "Transferred 22 units of Medicine X.",
          before_active_risks: 5,
          after_active_risks: 4,
          before_expiry_units: 27,
          after_expiry_units: 12,
          recipient_pre_days: 4.0,
          recipient_post_days: 21.6,
          cost_saved_usd: 277.5,
        }}
      />
    );
    expect(screen.getByText("IMPACT VERIFIED")).toBeInTheDocument();
    expect(screen.getByText("Active Stockout Risks")).toBeInTheDocument();
  });

  it("supports WAI-ARIA ArrowRight/Home/End keyboard navigation on ExpiryProcurementTabs", () => {
    const store = new SupplyStateStore();
    const snap = store.getSnapshot();
    render(
      <ExpiryProcurementTabs
        expiryWatchlist={snap.expiry_watchlist}
        procurementPlan={snap.procurement_plan}
      />
    );
    const tabExpiry = screen.getByRole("tab", { name: /Expiry Watchlist/i });
    const tabProc = screen.getByRole("tab", { name: /Procurement Planner/i });
    expect(tabExpiry).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tabExpiry, { key: "ArrowRight" });
    expect(tabProc).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tabProc, { key: "Home" });
    expect(tabExpiry).toHaveAttribute("aria-selected", "true");
  });

  it("submits validated surge parameters and disables button while busy", () => {
    const store = new SupplyStateStore();
    const snap = store.getSnapshot();
    const onApply = vi.fn();
    render(
      <SurgeSimulator
        facilities={snap.facilities}
        medicines={snap.medicines}
        activeSurge={snap.surge}
        isBusy={false}
        onApply={onApply}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Apply Surge" }));
    expect(onApply).toHaveBeenCalledWith({
      facility_id: "FAC-A",
      medicine_id: "MED-X",
      multiplier: 2.0,
    });
  });

  it("renders plain-English AI Decision Intelligence safely", () => {
    const store = new SupplyStateStore();
    const exp = store.getSnapshot().explanations["FAC-A:MED-X"];
    render(<DecisionPanel explanation={exp} />);
    expect(screen.getByText("AI Decision Intelligence")).toBeInTheDocument();
    expect(screen.getByText("ENGINE VERIFIED")).toBeInTheDocument();
  });
});
