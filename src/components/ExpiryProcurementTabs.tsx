/**
 * WAI-ARIA keyboard-accessible tablist for Expiry Watchlist and Procurement Planner.
 * @module components/ExpiryProcurementTabs
 */

import { useRef, useState, type KeyboardEvent } from "react";
import type { ExpiryRiskItem, ProcurementRecommendation } from "../shared/schemas.js";
import { ExpiryTable } from "./ExpiryTable.js";
import { ProcurementTable } from "./ProcurementTable.js";

/** Props accepted by ExpiryProcurementTabs. */
export interface ExpiryProcurementTabsProps {
  readonly expiryWatchlist: readonly ExpiryRiskItem[];
  readonly procurementPlan: readonly ProcurementRecommendation[];
}

/** Resolve the next tab index for ArrowLeft, ArrowRight, Home, and End keys. */
export function resolveNextTabIndex(current: number, key: string, total: number): number {
  if (key === "ArrowRight") {
    return (current + 1) % total;
  }
  if (key === "ArrowLeft") {
    return (current - 1 + total) % total;
  }
  if (key === "Home") {
    return 0;
  }
  if (key === "End") {
    return total - 1;
  }
  return -1;
}

/** Render accessible Expiry Watchlist and Procurement Planner tab panels. */
export function ExpiryProcurementTabs({
  expiryWatchlist,
  procurementPlan,
}: ExpiryProcurementTabsProps): JSX.Element {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const expiryTabRef = useRef<HTMLButtonElement | null>(null);
  const procurementTabRef = useRef<HTMLButtonElement | null>(null);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number): void => {
    const next = resolveNextTabIndex(idx, event.key, 2);
    if (next < 0) {
      return;
    }

    event.preventDefault();
    setActiveIndex(next);
    (next === 0 ? expiryTabRef : procurementTabRef).current?.focus();
  };

  return (
    <section
      aria-labelledby="tabs-heading"
      className="rounded-xl border border-slate-300 bg-white p-5"
    >
      <h2 id="tabs-heading" className="sr-only">
        Expiry Watchlist and Procurement Planner
      </h2>

      {/* Accessible tablist header */}
      <div
        role="tablist"
        aria-label="Expiry and Procurement Views"
        className="mb-4 flex gap-2 border-b-2 border-slate-200"
      >
        <button
          ref={expiryTabRef}
          id="tab-expiry"
          type="button"
          role="tab"
          aria-selected={activeIndex === 0}
          aria-controls="panel-expiry"
          tabIndex={activeIndex === 0 ? 0 : -1}
          onClick={() => setActiveIndex(0)}
          onKeyDown={(e) => handleKeyDown(e, 0)}
          className={`min-h-[44px] border-b-4 px-4 text-sm font-bold ${
            activeIndex === 0
              ? "border-clinical-primary text-clinical-primary"
              : "border-transparent text-slate-600"
          }`}
        >
          Expiry Watchlist ({expiryWatchlist.length})
        </button>

        <button
          ref={procurementTabRef}
          id="tab-procurement"
          type="button"
          role="tab"
          aria-selected={activeIndex === 1}
          aria-controls="panel-procurement"
          tabIndex={activeIndex === 1 ? 0 : -1}
          onClick={() => setActiveIndex(1)}
          onKeyDown={(e) => handleKeyDown(e, 1)}
          className={`min-h-[44px] border-b-4 px-4 text-sm font-bold ${
            activeIndex === 1
              ? "border-clinical-primary text-clinical-primary"
              : "border-transparent text-slate-600"
          }`}
        >
          Procurement Planner ({procurementPlan.length})
        </button>
      </div>

      {/* Tab panel 1: FEFO Expiry Watchlist */}
      <div
        id="panel-expiry"
        role="tabpanel"
        aria-labelledby="tab-expiry"
        hidden={activeIndex !== 0}
      >
        <ExpiryTable items={expiryWatchlist} />
      </div>

      {/* Tab panel 2: External Procurement Planner */}
      <div
        id="panel-procurement"
        role="tabpanel"
        aria-labelledby="tab-procurement"
        hidden={activeIndex !== 1}
      >
        <ProcurementTable items={procurementPlan} />
      </div>
    </section>
  );
}
