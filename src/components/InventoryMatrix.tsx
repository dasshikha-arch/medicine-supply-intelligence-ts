/**
 * Network Visibility Inventory Matrix showing stockout risk across facilities and medicines.
 * @module components/InventoryMatrix
 */

import { useMemo } from "react";
import type {
  Facility,
  Medicine,
  RiskTier,
  StockForecast,
  TransferProposal,
} from "../shared/schemas.js";
import { RedistributionMap } from "./RedistributionMap.js";

/** Props accepted by InventoryMatrix. */
export interface InventoryMatrixProps {
  readonly facilities: readonly Facility[];
  readonly medicines: readonly Medicine[];
  readonly forecasts: readonly StockForecast[];
  readonly proposals: readonly TransferProposal[];
  readonly selectedCellKey: string;
  readonly onSelectCell: (cellKey: string) => void;
}

/** Accessible color tokens mapped to each inventory risk tier. */
const TIER_STYLES: Readonly<Record<RiskTier, string>> = {
  critical: "border-red-300 bg-red-50 text-red-900",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  healthy: "border-emerald-300 bg-emerald-50 text-emerald-900",
};

/** Render the interactive Facility x Medicine risk matrix and redistribution topology map. */
export function InventoryMatrix({
  facilities,
  medicines,
  forecasts,
  proposals,
  selectedCellKey,
  onSelectCell,
}: InventoryMatrixProps): JSX.Element {
  // Index forecasts by "FAC:MED" for O(1) cell lookups during rendering.
  const forecastMap = useMemo(
    () => new Map(forecasts.map((fc) => [`${fc.facility_id}:${fc.medicine_id}`, fc])),
    [forecasts]
  );

  return (
    <section
      aria-labelledby="matrix-heading"
      className="rounded-xl border border-slate-300 bg-white p-5"
    >
      {/* Header and risk tier legend */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="matrix-heading" className="text-lg font-bold">
            Network Visibility &amp; Inventory Matrix
          </h2>
          <p className="text-sm text-slate-600">
            Select any cell to inspect 30-day consumption, FEFO batches, and AI rationale.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs font-bold" aria-label="Risk tier legend">
          <span className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-red-900">
            CRITICAL (&lt;5d)
          </span>
          <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-900">
            WARNING (5-14d)
          </span>
          <span
            className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-emerald-900"
          >
            HEALTHY (&gt;14d)
          </span>
        </div>
      </div>

      {/* Interactive facility-by-medicine stock table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Medicine inventory levels, days remaining, and daily burn rates by facility
          </caption>

          <thead>
            <tr className="border-b border-slate-300 bg-slate-50">
              <th scope="col" className="p-2.5 font-bold">
                Medicine
              </th>
              {facilities.map((fac) => (
                <th key={fac.facility_id} scope="col" className="p-2.5 font-bold">
                  {fac.name}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {medicines.map((med) => (
              <tr key={med.medicine_id} className="border-b border-slate-200">
                <th scope="row" className="p-2.5 align-top font-semibold">
                  <div>{med.name}</div>
                  <div className="text-xs font-normal text-slate-600">{med.generic_name}</div>
                </th>

                {facilities.map((fac) => {
                  const key = `${fac.facility_id}:${med.medicine_id}`;
                  const fc = forecastMap.get(key);
                  if (!fc) {
                    return <td key={key} className="p-2" />;
                  }

                  const isSelected = key === selectedCellKey;

                  return (
                    <td key={key} className="p-2">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onSelectCell(key)}
                        className={`flex min-h-[68px] w-full flex-col rounded-lg border-2 p-2.5 text-left ${TIER_STYLES[fc.risk_tier]} ${isSelected ? "ring-2 ring-sky-600" : ""}`}
                      >
                        <span className="text-base font-extrabold">{fc.current_stock} units</span>
                        <span className="text-xs font-bold">
                          {fc.days_remaining.toFixed(1)}d ({fc.risk_tier.toUpperCase()})
                        </span>
                        <span className="text-xs">Burn: {fc.daily_burn_rate}/day</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Visual logistics map */}
      <RedistributionMap facilities={facilities} proposals={proposals} />
    </section>
  );
}
