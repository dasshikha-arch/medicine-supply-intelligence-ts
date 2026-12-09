/**
 * Root accessible Healthcare Command Center application shell.
 * @module App
 */

import { AppHeader } from "./components/AppHeader.js";
import { DecisionPanel } from "./components/DecisionPanel.js";
import { ExpiryProcurementTabs } from "./components/ExpiryProcurementTabs.js";
import { ForecastInspector } from "./components/ForecastInspector.js";
import { InventoryMatrix } from "./components/InventoryMatrix.js";
import { KpiBar } from "./components/KpiBar.js";
import { RedistributionQueue } from "./components/RedistributionQueue.js";
import { StatusBanners } from "./components/StatusBanners.js";
import { SurgeSimulator } from "./components/SurgeSimulator.js";
import { useSupplyDashboard } from "./hooks/useSupplyDashboard.js";

/** Root MedPulse Supply Intelligence dashboard component. */
export function App(): JSX.Element {
  const ctrl = useSupplyDashboard();
  const snap = ctrl.snapshot;

  const selectedForecast = snap?.forecasts.find(
    (fc) => `${fc.facility_id}:${fc.medicine_id}` === ctrl.selectedCellKey
  );

  const activeExplanation =
    snap?.explanations[ctrl.selectedExplanationKey] ??
    snap?.explanations[ctrl.selectedCellKey];

  return (
    <div className="min-h-screen bg-clinical-bg text-clinical-ink">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <AppHeader
        baselineDate={snap?.baseline_date ?? "2026-12-07"}
        isLoading={ctrl.isLoading}
        onReset={ctrl.onReset}
      />

      <main
        id="main-content"
        tabIndex={-1}
        aria-busy={ctrl.isLoading}
        className="mx-auto max-w-7xl space-y-5 px-5 py-6"
      >
        <StatusBanners
          isLoading={ctrl.isLoading}
          error={ctrl.error}
          toast={ctrl.toast}
          onRetry={ctrl.onRetry}
        />

        {snap && (
          <>
            {/* Top-level KPIs and verified transfer impact */}
            <KpiBar kpis={snap.kpis} recentImpact={snap.recent_impact} />

            {/* Interactive outbreak demand surge stress-tester */}
            <SurgeSimulator
              facilities={snap.facilities}
              medicines={snap.medicines}
              activeSurge={snap.surge}
              isBusy={ctrl.isLoading}
              onApply={ctrl.onSurge}
            />

            {/* Network visibility matrix paired with AI decision rationale */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <InventoryMatrix
                  facilities={snap.facilities}
                  medicines={snap.medicines}
                  forecasts={snap.forecasts}
                  proposals={snap.transfer_proposals}
                  selectedCellKey={ctrl.selectedCellKey}
                  onSelectCell={ctrl.selectCell}
                />
              </div>

              <div className="lg:col-span-5">
                <DecisionPanel explanation={activeExplanation} />
              </div>
            </div>

            {/* Time-series forecast chart and FEFO batch breakdown */}
            <ForecastInspector forecast={selectedForecast} batches={snap.batches} />

            {/* Human-in-the-loop redistribution approval queue */}
            <RedistributionQueue
              proposals={snap.transfer_proposals}
              isBusy={ctrl.isLoading}
              onApprove={ctrl.onApprove}
              onReject={ctrl.onReject}
              onInspect={ctrl.selectExplanation}
            />

            {/* FEFO expiry watchlist and ROP external procurement planner */}
            <ExpiryProcurementTabs
              expiryWatchlist={snap.expiry_watchlist}
              procurementPlan={snap.procurement_plan}
            />
          </>
        )}
      </main>

      <footer className="py-6 text-center text-xs text-slate-600">
        MedPulse Supply Intelligence Platform — Simulated Last-Mile Healthcare Data
      </footer>
    </div>
  );
}
