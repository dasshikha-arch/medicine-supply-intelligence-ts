/**
 * Interactive Demand Surge simulator control allowing live outbreak stress-testing.
 * @module components/SurgeSimulator
 */

import { Flame } from "lucide-react";
import { useState, type FormEvent } from "react";
import { MAX_SURGE_MULTIPLIER, MIN_SURGE_MULTIPLIER } from "../shared/constants.js";
import type { Facility, Medicine, SurgeRequest, SurgeState } from "../shared/schemas.js";

/** Props accepted by SurgeSimulator. */
export interface SurgeSimulatorProps {
  readonly facilities: readonly Facility[];
  readonly medicines: readonly Medicine[];
  readonly activeSurge: SurgeState;
  readonly isBusy: boolean;
  readonly onApply: (payload: SurgeRequest) => void;
}

/** Render facility, medicine, and multiplier slider controls for demand surge simulation. */
export function SurgeSimulator({
  facilities,
  medicines,
  activeSurge,
  isBusy,
  onApply,
}: SurgeSimulatorProps): JSX.Element {
  const [facilityId, setFacilityId] = useState<string>(facilities[0]?.facility_id ?? "FAC-A");
  const [medicineId, setMedicineId] = useState<string>(medicines[0]?.medicine_id ?? "MED-X");
  const [multiplier, setMultiplier] = useState<number>(2.0);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply({ facility_id: facilityId, medicine_id: medicineId, multiplier });
  };

  return (
    <section
      aria-labelledby="surge-heading"
      className="rounded-xl border border-slate-300 bg-white p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="surge-heading" className="flex items-center gap-2 text-lg font-bold">
            <Flame className="h-5 w-5 text-amber-700" aria-hidden="true" />
            <span>Simulate Demand Surge</span>
          </h2>
          <p id="surge-help" className="text-sm text-slate-600">
            Model an outbreak spike ({MIN_SURGE_MULTIPLIER.toFixed(1)}x to{" "}
            {MAX_SURGE_MULTIPLIER.toFixed(1)}x) to recalculate stockouts and transfers live.
          </p>
        </div>
        <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-900">
          {activeSurge.multiplier > 1.0
            ? `${activeSurge.facility_id}/${activeSurge.medicine_id} (${activeSurge.multiplier}x)`
            : "Baseline Demand (1.0x)"}
        </span>
      </div>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-4 md:items-end">
        <div className="flex flex-col gap-1">
          <label htmlFor="surge-facility" className="text-xs font-bold text-slate-800">
            Facility
          </label>
          <select
            id="surge-facility"
            value={facilityId}
            aria-describedby="surge-help"
            onChange={(e) => setFacilityId(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            {facilities.map((fac) => (
              <option key={fac.facility_id} value={fac.facility_id}>
                {fac.name} — {fac.region}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="surge-medicine" className="text-xs font-bold text-slate-800">
            Medicine
          </label>
          <select
            id="surge-medicine"
            value={medicineId}
            aria-describedby="surge-help"
            onChange={(e) => setMedicineId(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            {medicines.map((med) => (
              <option key={med.medicine_id} value={med.medicine_id}>
                {med.name} — {med.generic_name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="surge-multiplier" className="text-xs font-bold text-slate-800">
            Surge Multiplier: <output htmlFor="surge-multiplier">{multiplier.toFixed(2)}x</output>
          </label>
          <input
            id="surge-multiplier"
            type="range"
            min={MIN_SURGE_MULTIPLIER}
            max={MAX_SURGE_MULTIPLIER}
            step={0.25}
            value={multiplier}
            aria-describedby="surge-help"
            onChange={(e) => setMultiplier(Number(e.target.value))}
            className="min-h-[44px] w-full accent-teal-700"
          />
        </div>
        <button
          type="submit"
          disabled={isBusy}
          className="min-h-[44px] rounded-lg bg-clinical-primary px-4 font-semibold text-white hover:bg-clinical-primaryHover disabled:opacity-60"
        >
          Apply Surge
        </button>
      </form>
    </section>
  );
}
