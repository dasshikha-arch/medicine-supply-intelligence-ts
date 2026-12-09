/**
 * React Testing Library tests for InventoryMatrix, RedistributionQueue,
 * BatchTable, AppHeader, StatusBanners, and ErrorBoundary.
 * @module __tests__/uiComponents.test
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppHeader } from "../components/AppHeader.js";
import { BatchTable } from "../components/BatchTable.js";
import { ErrorBoundary } from "../components/ErrorBoundary.js";
import { InventoryMatrix } from "../components/InventoryMatrix.js";
import { RedistributionQueue } from "../components/RedistributionQueue.js";
import { StatusBanners } from "../components/StatusBanners.js";
import { SupplyStateStore } from "../domain/stateStore.js";

function ThrowingChild(): JSX.Element {
  throw new Error("Simulated render crash");
}

describe("Additional UI Components & Error Recovery", () => {
  it("renders InventoryMatrix cells and triggers cell selection", () => {
    const store = new SupplyStateStore();
    const snap = store.getSnapshot();
    const onSelectCell = vi.fn();

    render(
      <InventoryMatrix
        facilities={snap.facilities}
        medicines={snap.medicines}
        forecasts={snap.forecasts}
        proposals={snap.transfer_proposals}
        selectedCellKey="FAC-A:MED-X"
        onSelectCell={onSelectCell}
      />
    );

    expect(screen.getByText("Network Visibility & Inventory Matrix")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
    if (buttons[1]) {
      fireEvent.click(buttons[1]);
      expect(onSelectCell).toHaveBeenCalledTimes(1);
    }
  });

  it("renders RedistributionQueue proposals and fires approve/reject/inspect callbacks", () => {
    const store = new SupplyStateStore();
    const snap = store.getSnapshot();
    const onApprove = vi.fn();
    const onReject = vi.fn();
    const onInspect = vi.fn();

    render(
      <RedistributionQueue
        proposals={snap.transfer_proposals}
        isBusy={false}
        onApprove={onApprove}
        onReject={onReject}
        onInspect={onInspect}
      />
    );

    const approveBtns = screen.getAllByRole("button", { name: "Approve Transfer" });
    const dismissBtns = screen.getAllByRole("button", { name: "Dismiss" });
    const inspectBtns = screen.getAllByRole("button", { name: "Inspect AI Rationale" });

    if (approveBtns[0] && dismissBtns[0] && inspectBtns[0]) {
      fireEvent.click(approveBtns[0]);
      fireEvent.click(dismissBtns[0]);
      fireEvent.click(inspectBtns[0]);
    }

    expect(onApprove).toHaveBeenCalledTimes(1);
    expect(onReject).toHaveBeenCalledTimes(1);
    expect(onInspect).toHaveBeenCalledTimes(1);
  });

  it("renders BatchTable empty state and populated rows", () => {
    const { rerender } = render(<BatchTable batches={[]} />);
    expect(screen.getByText("No active batches remaining.")).toBeInTheDocument();

    rerender(
      <BatchTable
        batches={[
          {
            batch_id: "B-402",
            facility_id: "FAC-B",
            medicine_id: "MED-X",
            quantity: 40,
            expiry_date: "2027-01-01",
          },
        ]}
      />
    );
    expect(screen.getByText("B-402")).toBeInTheDocument();
  });

  it("renders AppHeader, StatusBanners, and ErrorBoundary recovery alert", () => {
    const onReset = vi.fn();
    const onRetry = vi.fn();

    render(
      <>
        <AppHeader baselineDate="2026-12-07" isLoading={false} onReset={onReset} />
        <StatusBanners
          isLoading={true}
          error="Network timeout"
          toast="Saved"
          onRetry={onRetry}
        />
      </>
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset Baseline" }));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();

    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    );
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    spy.mockRestore();
  });
});
