/**
 * Accessible FEFO Expiry Watchlist data table component.
 * @module components/ExpiryTable
 */

import type { ExpiryAction, ExpiryRiskItem } from "../shared/schemas.js";

/** Props accepted by ExpiryTable. */
export interface ExpiryTableProps {
  readonly items: readonly ExpiryRiskItem[];
}

/** Human-readable badge labels for each expiry mitigation action. */
const ACTION_LABELS: Readonly<Record<ExpiryAction, string>> = {
  redistribute: "REDISTRIBUTE",
  prioritize_dispensing: "PRIORITIZE FEFO",
  flag_disposal: "FLAG DISPOSAL",
};

/** Render batch-level expiry risk items with recommended FEFO actions. */
export function ExpiryTable({ items }: ExpiryTableProps): JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">
          Medicine batches approaching expiry with at-risk units and recommended actions
        </caption>

        <thead>
          <tr className="border-b border-slate-300 bg-slate-50">
            <th scope="col" className="p-2.5 font-bold">
              Batch
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Facility
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Medicine
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Qty
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Expiry
            </th>
            <th scope="col" className="p-2.5 font-bold">
              At-Risk
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Value at Risk
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Action
            </th>
          </tr>
        </thead>

        <tbody>
          {items.map((item) => (
            <tr key={item.batch_id} className="border-b border-slate-200">
              <td className="p-2.5 font-mono font-semibold">{item.batch_id}</td>
              <td className="p-2.5">{item.facility_name}</td>
              <td className="p-2.5">{item.medicine_name}</td>
              <td className="p-2.5">{item.quantity}</td>
              <td className="p-2.5">
                {item.expiry_date} ({item.days_until_expiry}d)
              </td>
              <td className="p-2.5 font-bold">{item.at_risk_units}</td>
              <td className="p-2.5">${item.value_at_risk_usd.toFixed(2)}</td>
              <td className="p-2.5">
                <span
                  className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-900"
                >
                  {ACTION_LABELS[item.recommended_action]}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
