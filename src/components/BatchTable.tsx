/**
 * Accessible FEFO batch breakdown table for a selected facility-medicine pair.
 * @module components/BatchTable
 */

import type { InventoryBatch } from "../shared/schemas.js";

/** Props accepted by BatchTable. */
export interface BatchTableProps {
  readonly batches: readonly InventoryBatch[];
}

/** Render sorted FEFO inventory batches with unit counts and expiry dates. */
export function BatchTable({ batches }: BatchTableProps): JSX.Element {
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold text-slate-800">Batch-Level FEFO Breakdown</h3>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">FEFO inventory batches for selected medicine</caption>

          <thead>
            <tr className="border-b border-slate-300 bg-slate-50">
              <th scope="col" className="p-2 font-bold">
                Batch ID
              </th>
              <th scope="col" className="p-2 font-bold">
                Units
              </th>
              <th scope="col" className="p-2 font-bold">
                Expiry Date
              </th>
            </tr>
          </thead>

          <tbody>
            {batches.length === 0 ? (
              <tr>
                <td colSpan={3} className="p-3 text-slate-600">
                  No active batches remaining.
                </td>
              </tr>
            ) : (
              batches.map((batch) => (
                <tr key={batch.batch_id} className="border-b border-slate-200">
                  <td className="p-2 font-mono font-semibold">{batch.batch_id}</td>
                  <td className="p-2">{batch.quantity}</td>
                  <td className="p-2">{batch.expiry_date}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
