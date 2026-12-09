/**
 * React Error Boundary preventing unexpected rendering errors from blanking the UI.
 * @module components/ErrorBoundary
 */

import { Component, type ReactNode } from "react";

/** Props accepted by ErrorBoundary. */
export interface ErrorBoundaryProps {
  readonly children: ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

/** Catch unexpected runtime errors in child components and render a safe recovery view. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { hasError: false };

  /** Transition to fallback state when a descendant throws during render. */
  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  /** Render either the healthy application tree or a safe recovery banner. */
  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-12 max-w-xl rounded-xl border border-red-300 bg-red-50 p-6 text-red-900"
        >
          <h1 className="text-lg font-bold">Something went wrong</h1>
          <p className="mt-2 text-sm">
            The supply intelligence dashboard encountered an unexpected rendering error. Reload
            the page to restore the baseline view.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}
