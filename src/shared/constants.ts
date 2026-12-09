/**
 * Centralized domain, security, caching, and runtime limits.
 * Zero magic numbers or magic strings outside this module.
 * @module shared/constants
 */

// --- Domain & Forecasting Parameters ---

export const BASELINE_DATE_ISO = "2026-12-07";
export const CRITICAL_DAYS_THRESHOLD = 5.0;
export const WARNING_DAYS_THRESHOLD = 14.0;
export const SAFETY_BUFFER_DAYS = 14.0;
export const TARGET_COVERAGE_DAYS = 21.0;
export const RECENT_WINDOW_DAYS = 7;
export const FORECAST_HORIZON_DAYS = 14;
export const RECENT_WEIGHT = 0.6;
export const PRIOR_WEIGHT = 0.4;
export const DISPOSAL_EXPIRY_DAYS = 5;
export const PRIORITIZE_EXPIRY_DAYS = 45;
export const MIN_BURN_RATE = 0.01;
export const MAX_DAYS_FALLBACK = 999.0;
export const SURGE_EXPLANATION_PCT = 5.0;
export const EARTH_RADIUS_KM = 6371.0;
export const AVERAGE_TRUCK_SPEED_KMPH = 18.0;
export const BASE_DISPATCH_HOURS = 0.9;

// --- Security & Payload Limits ---

export const MAX_JSON_BODY_BYTES = 16 * 1024;
export const MAX_JSON_NESTING_DEPTH = 8;
export const MIN_SURGE_MULTIPLIER = 1.0;
export const MAX_SURGE_MULTIPLIER = 5.0;
export const MAX_ID_LENGTH = 64;
export const MAX_NOTES_LENGTH = 500;
export const MAX_CONTEXT_SUMMARY_CHARS = 2000;
export const MAX_LLM_RESPONSE_CHARS = 4000;
export const MAX_LLM_FIELD_CHARS = 600;
export const MAX_CLIENT_IP_LENGTH = 64;
export const ETAG_HEX_LENGTH = 24;
export const STATIC_CACHE_MAX_AGE_SEC = 3600;

// --- Server Runtime Defaults & Timeouts ---

export const DEFAULT_PORT = 8000;
export const MAX_PORT = 65535;
export const DEFAULT_RATE_LIMIT_REQUESTS = 120;
export const MAX_RATE_LIMIT_REQUESTS = 10000;
export const DEFAULT_RATE_LIMIT_WINDOW_SEC = 60;
export const MAX_RATE_LIMIT_WINDOW_SEC = 3600;
export const DEFAULT_MAX_CONCURRENT = 32;
export const MAX_CONCURRENT_CAP = 256;
export const LLM_TIMEOUT_MS = 10000;
export const SERVER_REQUEST_TIMEOUT_MS = 15000;
export const SERVER_HEADERS_TIMEOUT_MS = 10000;
export const SERVER_KEEP_ALIVE_TIMEOUT_MS = 5000;
export const TOAST_DURATION_MS = 4000;

// --- HTTP Status Codes ---

export const HTTP_STATUS = {
  OK: 200,
  NO_CONTENT: 204,
  NOT_MODIFIED: 304,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
} as const;
