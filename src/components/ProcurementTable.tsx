/**
 * Accessible Procurement Planner data table component.
 * @module components/ProcurementTable
 */

import type { ProcurementRecommendation } from "../shared/schemas.js";

/** Props accepted by ProcurementTable. */
export interface ProcurementTableProps {
  readonly items: readonly ProcurementRecommendation[];
}

/** Render ROP-based external procurement recommendations and redistribution offsets. */
export function ProcurementTable({ items }: ProcurementTableProps): JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">
          Reorder point analysis and external purchase order recommendations by facility
        </caption>

        <thead>
          <tr className="border-b border-slate-300 bg-slate-50">
            <th scope="col" className="p-2.5 font-bold">
              Facility
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Medicine
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Stock / ROP
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Lead Time
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Incoming TX
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Recommended PO
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Status
            </th>
            <th scope="col" className="p-2.5 font-bold">
              Warning
            </th>
          </tr>
        </thead>

        <tbody>
          {items.map((item) => {
            const isSolved = item.status === "solved_via_redistribution";

            return (
              <tr
                key={`${item.facility_id}:${item.medicine_id}`}
                className="border-b border-slate-200"
              >
                <td className="p-2.5">{item.facility_name}</td>
                <td className="p-2.5">{item.medicine_name}</td>
                <td className="p-2.5">
                  {item.current_stock} / {item.reorder_point_units}
                </td>
                <td className="p-2.5">{item.supplier_lead_time_days}d</td>
                <td className="p-2.5">{item.incoming_transfer_units}u</td>
                <td className="p-2.5 font-semibold">
                  {item.recommended_po_units} (${item.estimated_po_cost_usd.toFixed(2)})
                </td>
                <td className="p-2.5">
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-bold ${
                      isSolved
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-red-300 bg-red-50 text-red-900"
                    }`}
                  >
                    {isSolved ? "SOLVED VIA REDISTRIBUTION" : "REQUIRES EXTERNAL PROCUREMENT"}
                  </span>
                </td>
                <td className="p-2.5 text-xs text-slate-700">{item.lead_time_warning}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
