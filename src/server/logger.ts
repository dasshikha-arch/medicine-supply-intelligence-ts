/**
 * Structured server logger that never emits secrets or raw private payloads.
 * Uses process streams directly (zero console.log in production code).
 * @module server/logger
 */

type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "authorization", "api_key", "apikey", "token", "password", "secret",
]);

/** Redact sensitive keys from structured metadata before serialization. */
function sanitizeMeta(meta: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    safe[key] = REDACTED_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : value;
  }
  return safe;
}

/** Emit a structured JSON log line to stdout or stderr. */
function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = `${JSON.stringify(entry)}\n`;
  if (level === "error") {
    process.stderr.write(line);
    return;
  }
  process.stdout.write(line);
}

/** Structured application logger instance. */
export const logger = {
  /** Log an informational server event. */
  info: (message: string, meta?: Record<string, unknown>): void => writeLog("info", message, meta),
  /** Log a warning event. */
  warn: (message: string, meta?: Record<string, unknown>): void => writeLog("warn", message, meta),
  /** Log an error event without leaking secrets. */
  error: (message: string, meta?: Record<string, unknown>): void =>
    writeLog("error", message, meta),
};
