/**
 * Accessible loading progress banner, error recovery alert, and live toast notification.
 * @module components/StatusBanners
 */

/** Props accepted by StatusBanners. */
export interface StatusBannersProps {
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly toast: string | null;
  readonly onRetry: () => void;
}

/** Render status feedback banners for loading, recoverable errors, and action toasts. */
export function StatusBanners({
  isLoading,
  error,
  toast,
  onRetry,
}: StatusBannersProps): JSX.Element {
  return (
    <>
      {isLoading && (
        <div
          role="progressbar"
          aria-label="Loading supply intelligence data"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={60}
          aria-valuetext="Loading"
          className="rounded-xl border border-blue-300 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-900"
        >
          Recalculating supply network intelligence...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] rounded-lg border border-red-400 bg-white px-4 text-xs font-bold text-red-900"
          >
            Retry
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 max-w-sm rounded-lg border-l-4 border-clinical-primary bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </>
  );
}
