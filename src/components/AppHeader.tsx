/**
 * Top command-center header bar with brand identity, baseline date badge, and reset control.
 * @module components/AppHeader
 */

import { RotateCcw } from "lucide-react";

/** Props accepted by AppHeader. */
export interface AppHeaderProps {
  readonly baselineDate: string;
  readonly isLoading: boolean;
  readonly onReset: () => void;
}

/** Render the persistent application header bar. */
export function AppHeader({ baselineDate, isLoading, onReset }: AppHeaderProps): JSX.Element {
  return (
    <header className="border-b-4 border-clinical-primary bg-slate-900 text-white">
      <div
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4"
      >
        {/* Brand logo and subtitle */}
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-clinical-primary font-extrabold"
          >
            MP
          </span>
          <div>
            <h1 className="text-xl font-bold leading-tight">MedPulse Supply Intelligence</h1>
            <p className="text-xs text-slate-300">
              Last-Mile Essential Medicine Stockout &amp; Expiry Command Center
            </p>
          </div>
        </div>

        {/* Baseline date indicator and simulation reset action */}
        <div className="flex items-center gap-3">
          <span
            className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold"
          >
            Baseline: {baselineDate}
          </span>

          <button
            type="button"
            disabled={isLoading}
            onClick={onReset}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Baseline</span>
          </button>
        </div>
      </div>
    </header>
  );
}
