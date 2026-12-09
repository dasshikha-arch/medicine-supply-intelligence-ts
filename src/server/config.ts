/**
 * Validated server-side environment configuration loader cached once at startup.
 * @module server/config
 */

import path from "node:path";
import { z } from "zod";
import {
  DEFAULT_MAX_CONCURRENT,
  DEFAULT_PORT,
  DEFAULT_RATE_LIMIT_REQUESTS,
  DEFAULT_RATE_LIMIT_WINDOW_SEC,
  LLM_TIMEOUT_MS,
  MAX_CONCURRENT_CAP,
  MAX_PORT,
  MAX_RATE_LIMIT_REQUESTS,
  MAX_RATE_LIMIT_WINDOW_SEC,
} from "../shared/constants.js";

// --- Defaults & Environment Schema ---

const DEFAULT_ORIGINS: readonly string[] = [
  "http://127.0.0.1:8000",
  "http://localhost:8000",
  "http://localhost:5173",
];

const EnvSchema = z.object({
  APP_HOST: z.string().trim().min(1).default("127.0.0.1"),
  APP_PORT: z.coerce.number().int().min(1).max(MAX_PORT).default(DEFAULT_PORT),
  ALLOWED_ORIGINS: z.string().optional().default(""),
  RATE_LIMIT_REQUESTS: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_RATE_LIMIT_REQUESTS)
    .default(DEFAULT_RATE_LIMIT_REQUESTS),
  RATE_LIMIT_WINDOW_SEC: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_RATE_LIMIT_WINDOW_SEC)
    .default(DEFAULT_RATE_LIMIT_WINDOW_SEC),
  MAX_CONCURRENT_REQUESTS: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_CONCURRENT_CAP)
    .default(DEFAULT_MAX_CONCURRENT),
  OPERATOR_API_TOKEN: z.string().optional().default(""),
  LLM_API_URL: z.string().optional().default(""),
  LLM_API_KEY: z.string().optional().default(""),
  LLM_MODEL: z.string().trim().min(1).default("gemini-2.5-flash"),
});

/** Immutable validated server configuration contract. */
export interface ServerConfig {
  readonly host: string;
  readonly port: number;
  readonly allowedOrigins: readonly string[];
  readonly rateLimitRequests: number;
  readonly rateLimitWindowSec: number;
  readonly maxConcurrentRequests: number;
  readonly staticDir: string;
  readonly operatorApiToken: string | null;
  readonly llmApiUrl: string | null;
  readonly llmApiKey: string | null;
  readonly llmModel: string;
  readonly llmTimeoutMs: number;
}

// --- Validation Helpers ---

/** Validate that an optional external LLM URL uses HTTPS with a valid host. */
export function validateHttpsUrl(rawUrl: string): string | null {
  const cleaned = rawUrl.trim();
  if (!cleaned) {
    return null;
  }

  const parsed = new URL(cleaned);
  if (parsed.protocol !== "https:" || !parsed.hostname) {
    throw new Error("LLM_API_URL must use https:// with a valid hostname");
  }

  return cleaned;
}

/** Parse comma-separated CORS allowlist while rejecting wildcards. */
function parseOrigins(raw: string): readonly string[] {
  const cleaned = raw.trim();
  if (!cleaned) {
    return DEFAULT_ORIGINS;
  }

  const items = cleaned
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter((item) => item.length > 0);

  if (items.includes("*")) {
    throw new Error("Wildcard '*' is forbidden in ALLOWED_ORIGINS");
  }

  return items.length > 0 ? items : DEFAULT_ORIGINS;
}

// --- Public Loader ---

/** Load and validate immutable server configuration from process.env. */
export function loadServerConfig(
  env: NodeJS.ProcessEnv = process.env,
  staticDir?: string
): ServerConfig {
  const parsed = EnvSchema.parse(env);
  const resolvedStatic = path.resolve(staticDir ?? path.join(process.cwd(), "dist"));

  return {
    host: parsed.APP_HOST,
    port: parsed.APP_PORT,
    allowedOrigins: parseOrigins(parsed.ALLOWED_ORIGINS),
    rateLimitRequests: parsed.RATE_LIMIT_REQUESTS,
    rateLimitWindowSec: parsed.RATE_LIMIT_WINDOW_SEC,
    maxConcurrentRequests: parsed.MAX_CONCURRENT_REQUESTS,
    staticDir: resolvedStatic,
    operatorApiToken: parsed.OPERATOR_API_TOKEN.trim() || null,
    llmApiUrl: validateHttpsUrl(parsed.LLM_API_URL),
    llmApiKey: parsed.LLM_API_KEY.trim() || null,
    llmModel: parsed.LLM_MODEL,
    llmTimeoutMs: LLM_TIMEOUT_MS,
  };
}
