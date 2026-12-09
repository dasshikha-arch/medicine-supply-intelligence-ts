/**
 * Recharts consumption & stockout projection chart paired with FEFO batch breakdown.
 * @module components/ForecastInspector
 */

import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { InventoryBatch, StockForecast } from "../shared/schemas.js";
import { BatchTable } from "./BatchTable.js";

/** Props accepted by ForecastInspector. */
export interface ForecastInspectorProps {
  readonly forecast: StockForecast | undefined;
  readonly batches: readonly InventoryBatch[];
}

interface ChartPoint {
  readonly day: string;
  readonly consumption: number | null;
  readonly projectedStock: number | null;
}

/** Build combined Recharts data points from recent 14-day history and 14-day projection. */
function buildChartSeries(forecast: StockForecast): ChartPoint[] {
  const points: ChartPoint[] = [];
  const recentHistory = forecast.history_30d.slice(-14);

  recentHistory.forEach((value, idx) => {
    points.push({
      day: `D-${recentHistory.length - idx}`,
      consumption: value,
      projectedStock: null,
    });
  });

  forecast.forecast_14d.forEach((value, idx) => {
    points.push({
      day: `D+${idx + 1}`,
      consumption: null,
      projectedStock: value,
    });
  });

  return points;
}

/** Render Recharts trend chart and sorted FEFO batch table for the selected cell. */
export function ForecastInspector({ forecast, batches }: ForecastInspectorProps): JSX.Element {
  const chartData = useMemo(() => (forecast ? buildChartSeries(forecast) : []), [forecast]);

  const pairBatches = useMemo(() => {
    if (!forecast) {
      return [];
    }

    return batches
      .filter(
        (b) => b.facility_id === forecast.facility_id && b.medicine_id === forecast.medicine_id
      )
      .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  }, [batches, forecast]);

  if (!forecast) {
    return (
      <section className="rounded-xl border border-slate-300 bg-white p-5">
        <p className="text-sm text-slate-600">Select a cell in the matrix to inspect forecasts.</p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="inspector-heading"
      className="rounded-xl border border-slate-300 bg-white p-5"
    >
      {/* Inspector header and risk badge */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="inspector-heading" className="text-lg font-bold">
            Forecast &amp; Batch Inspector
          </h2>
          <p className="text-sm text-slate-600">
            {forecast.medicine_name} at {forecast.facility_name} — {forecast.current_stock} units (
            {forecast.days_remaining}d remaining, projected stockout{" "}
            {forecast.projected_stockout_date})
          </p>
        </div>

        <span className="rounded bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
          {forecast.risk_tier.toUpperCase()}
        </span>
      </div>

      {/* Chart and FEFO batch table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h3 className="mb-2 text-sm font-bold text-slate-800">
            Recent Consumption &amp; 14-Day Stock Projection
          </h3>
          <div
            role="img"
            aria-label="Line chart of recent daily consumption and 14-day projected stock"
            className="h-60 w-full rounded-lg border border-slate-200 bg-slate-50 p-2"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="consumption"
                  name="Daily Burn"
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="projectedStock"
                  name="Projected Stock"
                  stroke="#b91c1c"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-2">
          <BatchTable batches={pairBatches} />
        </div>
      </div>
    </section>
  );
}
