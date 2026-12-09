/**
 * Typed frontend API client with Zod validation, request cancellation, and static-host fallback.
 * @module services/apiClient
 */

import { SupplyStateStore } from "../domain/stateStore.js";
import {
  DashboardSnapshotSchema,
  type DashboardSnapshot,
  type SurgeRequest,
} from "../shared/schemas.js";

// --- Client State ---

let activeController: AbortController | null = null;
let localStore: SupplyStateStore | null = null;
let useLocalFallback = false;

/** Lazily initialize the in-browser domain store for static deployments (e.g. GitHub Pages). */
function getLocalStore(): SupplyStateStore {
  if (!localStore) {
    localStore = new SupplyStateStore();
  }
  return localStore;
}

/** Reset internal fallback state (used by unit tests). */
export function resetApiClientState(): void {
  activeController = null;
  localStore = null;
  useLocalFallback = false;
}

// --- Transport Helpers ---

/** Build standard JSON request headers for GET and POST requests. */
function buildHeaders(hasBody: boolean): Record<string, string> {
  if (hasBody) {
    return { Accept: "application/json", "Content-Type": "application/json" };
  }
  return { Accept: "application/json" };
}

/** Detect static-host responses where no live backend API is mounted. */
function isStaticHostResponse(status: number, contentType: string): boolean {
  return status === 404 || status === 405 || !contentType.includes("application/json");
}

/** Extract a safe, readable error message from an API error payload. */
function extractErrorMessage(payload: unknown, status: number): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return `HTTP ${status}`;
}

/** Execute the in-browser fallback engine and validate the snapshot with Zod. */
function runLocalFallback(fallback: () => DashboardSnapshot): DashboardSnapshot {
  useLocalFallback = true;
  return DashboardSnapshotSchema.parse(fallback());
}

/** Cancel any stale in-flight request and execute a fresh fetch call. */
async function fetchWithAbort(
  url: string,
  method: "GET" | "POST",
  body?: unknown
): Promise<Response> {
  if (activeController) {
    activeController.abort();
  }

  const controller = new AbortController();
  activeController = controller;

  return fetch(url, {
    method,
    headers: buildHeaders(body !== undefined),
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: controller.signal,
  });
}

/** Parse and validate a live HTTP response, throwing on API error status codes. */
async function parseSnapshotResponse(response: Response): Promise<DashboardSnapshot> {
  const payload: unknown = await response
    .json()
    .catch(() => ({ error: "Invalid server response" }));

  if (!response.ok) {
    throw new Error(extractErrorMessage(payload, response.status));
  }

  return DashboardSnapshotSchema.parse(payload);
}

/** Execute a typed snapshot request with automatic static-host fallback. */
async function requestSnapshot(
  url: string,
  method: "GET" | "POST",
  fallback: () => DashboardSnapshot,
  body?: unknown
): Promise<DashboardSnapshot> {
  if (useLocalFallback) {
    return DashboardSnapshotSchema.parse(fallback());
  }

  let response: Response;
  try {
    response = await fetchWithAbort(url, method, body);
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw err;
    }
    return runLocalFallback(fallback);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (isStaticHostResponse(response.status, contentType)) {
    return runLocalFallback(fallback);
  }

  return parseSnapshotResponse(response);
}

// --- Public API ---

/** Fetch the current Medicine Supply Intelligence dashboard snapshot. */
export function fetchDashboard(): Promise<DashboardSnapshot> {
  return requestSnapshot("/api/dashboard", "GET", () => getLocalStore().getSnapshot());
}

/** Approve a pending transfer proposal and recalculate network inventory. */
export function approveTransfer(proposalId: string): Promise<DashboardSnapshot> {
  return requestSnapshot(
    "/api/transfers/approve",
    "POST",
    () => getLocalStore().approveTransfer(proposalId),
    { proposal_id: proposalId }
  );
}

/** Dismiss a pending transfer proposal from the approval queue. */
export function rejectTransfer(proposalId: string): Promise<DashboardSnapshot> {
  return requestSnapshot(
    "/api/transfers/reject",
    "POST",
    () => getLocalStore().rejectTransfer(proposalId),
    { proposal_id: proposalId }
  );
}

/** Apply a demand surge multiplier to a specific facility and medicine. */
export function applyDemandSurge(payload: SurgeRequest): Promise<DashboardSnapshot> {
  return requestSnapshot(
    "/api/simulate/surge",
    "POST",
    () =>
      getLocalStore().simulateSurge(payload.facility_id, payload.medicine_id, payload.multiplier),
    payload
  );
}

/** Reset simulation state back to the initial baseline scenario. */
export function resetBaseline(): Promise<DashboardSnapshot> {
  return requestSnapshot("/api/simulate/reset", "POST", () => getLocalStore().reset(), {});
}
