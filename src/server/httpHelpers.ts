/**
 * HTTP request parsing, constant-time operator auth, and JSON response helpers.
 * @module server/httpHelpers
 */

import crypto from "node:crypto";
import {
  HTTP_STATUS,
  MAX_JSON_BODY_BYTES,
  MAX_JSON_NESTING_DEPTH,
} from "../shared/constants.js";
import { AuthError, ValidationError } from "../shared/errors.js";

// --- Request & Response Contracts ---

/** Normalized HTTP request input for framework-free testability. */
export interface RouterRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  readonly body: Buffer;
  readonly remoteAddress?: string;
}

/** Normalized HTTP response output returned by SupplyRouter. */
export interface RouterResponse {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: Buffer;
}

// --- Header & Auth Helpers ---

/** Read a single lowercase header value safely. */
export function getHeader(
  headers: Readonly<Record<string, string | string[] | undefined>>,
  name: string
): string | undefined {
  const val = headers[name.toLowerCase()];
  return Array.isArray(val) ? val[0] : val;
}

/** Verify constant-time Bearer token when OPERATOR_API_TOKEN is configured. */
export function assertOperatorAuth(
  headers: Readonly<Record<string, string | string[] | undefined>>,
  expectedToken: string | null
): void {
  if (!expectedToken) {
    return;
  }

  const auth = getHeader(headers, "authorization") ?? "";
  if (!auth.startsWith("Bearer ")) {
    throw new AuthError("Operator authorization required");
  }

  const provided = Buffer.from(auth.slice(7).trim(), "utf8");
  const expected = Buffer.from(expectedToken, "utf8");

  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    throw new AuthError("Invalid operator token");
  }
}

// --- JSON Parsing & Serialization ---

/** Verify parsed JSON depth stays within MAX_JSON_NESTING_DEPTH. */
function checkJsonDepth(value: unknown, depth: number = 1): boolean {
  if (depth > MAX_JSON_NESTING_DEPTH) {
    return false;
  }

  if (Array.isArray(value)) {
    return value.every((item) => checkJsonDepth(item, depth + 1));
  }

  if (typeof value === "object" && value !== null) {
    return Object.values(value).every((item) => checkJsonDepth(item, depth + 1));
  }

  return true;
}

/** Parse and validate JSON object body with Content-Type, size, and depth guards. */
export function parseJsonBody(req: RouterRequest): unknown {
  const contentType = (getHeader(req.headers, "content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    throw new ValidationError(
      "Content-Type must be application/json",
      HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE
    );
  }

  if (req.body.byteLength > MAX_JSON_BODY_BYTES) {
    throw new ValidationError(
      `Request body exceeds ${MAX_JSON_BODY_BYTES} bytes`,
      HTTP_STATUS.PAYLOAD_TOO_LARGE
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(req.body.toString("utf8"));
  } catch {
    throw new ValidationError("Invalid JSON payload", HTTP_STATUS.BAD_REQUEST);
  }

  if (!checkJsonDepth(parsed)) {
    throw new ValidationError("JSON nesting depth exceeded", HTTP_STATUS.BAD_REQUEST);
  }

  return parsed;
}

/** Serialize a JSON response payload with security and CORS headers. */
export function jsonResponse(
  status: number,
  payload: unknown,
  baseHeaders: Record<string, string>,
  isHead: boolean = false
): RouterResponse {
  const body = isHead ? Buffer.alloc(0) : Buffer.from(JSON.stringify(payload), "utf8");

  return {
    status,
    headers: { ...baseHeaders, "Content-Type": "application/json; charset=utf-8" },
    body,
  };
}
