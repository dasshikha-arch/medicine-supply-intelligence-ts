/**
 * Visual SVG topology map of active inter-facility medicine redistribution routes.
 * @module components/RedistributionMap
 */

import type { Facility, TransferProposal } from "../shared/schemas.js";

/** Props accepted by RedistributionMap. */
export interface RedistributionMapProps {
  readonly facilities: readonly Facility[];
  readonly proposals: readonly TransferProposal[];
}

/** Fixed 2D schematic coordinates for the three regional healthcare nodes. */
const NODE_COORDS: Readonly<Record<string, { readonly x: number; readonly y: number }>> = {
  "FAC-A": { x: 110, y: 45 },
  "FAC-B": { x: 280, y: 120 },
  "FAC-C": { x: 450, y: 50 },
};

/** Render a clean SVG logistics map showing facility hubs and pending transfer arcs. */
export function RedistributionMap({
  facilities,
  proposals,
}: RedistributionMapProps): JSX.Element {
  return (
    <div>
      <h3 className="mt-5 mb-2 text-sm font-bold text-slate-800">
        Active Inter-Facility Redistribution Map
      </h3>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
        <svg
          viewBox="0 0 560 160"
          className="h-auto w-full"
          role="img"
          aria-label="Regional healthcare facility redistribution map"
        >
          {/* Active transfer route lines */}
          {proposals.slice(0, 3).map((prop) => {
            const from = NODE_COORDS[prop.source_facility_id];
            const to = NODE_COORDS[prop.dest_facility_id];
            if (!from || !to) {
              return null;
            }

            return (
              <g key={prop.proposal_id}>
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                />
                <text
                  x={(from.x + to.x) / 2}
                  y={(from.y + to.y) / 2 - 6}
                  fill="#0f172a"
                  fontSize={10}
                  textAnchor="middle"
                >
                  {prop.medicine_name} ({prop.quantity}u, {prop.eta_hours}h)
                </text>
              </g>
            );
          })}

          {/* Facility hub nodes */}
          {facilities.map((fac) => {
            const pos = NODE_COORDS[fac.facility_id];
            if (!pos) {
              return null;
            }

            return (
              <g key={fac.facility_id}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={20}
                  fill="#0f172a"
                  stroke="#0f766e"
                  strokeWidth={3}
                />
                <text x={pos.x} y={pos.y + 4} fill="#ffffff" fontSize={11} textAnchor="middle">
                  {fac.facility_id}
                </text>
                <text x={pos.x} y={pos.y + 33} fill="#0f172a" fontSize={11} textAnchor="middle">
                  {fac.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
