/**
 * Optional HTTPS-only external LLM client with prompt-injection and Zod schema guards.
 * @module server/services/llmClient
 */

import { HTTP_STATUS, MAX_LLM_RESPONSE_CHARS } from "../../shared/constants.js";
import { ProviderError } from "../../shared/errors.js";
import { DecisionExplanationSchema, type DecisionExplanation } from "../../shared/schemas.js";
import { validateHttpsUrl } from "../config.js";
import { buildLlmPromptEnvelope } from "../../domain/explainability.js";

/** Fetch transport signature allowing deterministic dependency injection in tests. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Validate strict JSON explanation output returned by an external LLM. */
export function validateLlmResponse(targetId: string, rawText: string): DecisionExplanation {
  if (!rawText || rawText.length > MAX_LLM_RESPONSE_CHARS) {
    throw new ProviderError(
      HTTP_STATUS.BAD_GATEWAY,
      "External AI returned empty or oversized reply"
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new ProviderError(HTTP_STATUS.BAD_GATEWAY, "External AI returned malformed JSON");
  }
  const validated = DecisionExplanationSchema.safeParse({
    ...(typeof parsed === "object" && parsed !== null ? parsed : {}),
    target_id: targetId,
    source: "external_llm",
  });
  if (!validated.success) {
    throw new ProviderError(
      HTTP_STATUS.BAD_GATEWAY,
      "External AI response failed schema validation"
    );
  }
  return validated.data;
}

/** Optional external LLM client supporting dependency-injected fetch transport. */
export class ExternalLlmClient {
  private readonly apiUrl: string | null;
  private readonly apiKey: string | null;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: FetchLike;

  /** Initialize client with validated HTTPS URL and injectable fetch transport. */
  public constructor(
    apiUrl: string | null,
    apiKey: string | null,
    model: string,
    timeoutMs: number,
    fetchImpl: FetchLike = globalThis.fetch
  ) {
    this.apiUrl = apiUrl ? validateHttpsUrl(apiUrl) : null;
    this.apiKey = apiKey;
    this.model = model;
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
  }

  /** Request a schema-validated explanation from the configured external LLM. */
  public async generateExplanation(
    targetId: string,
    contextSummary: string,
    userNote: string
  ): Promise<DecisionExplanation> {
    if (!this.apiUrl || !this.apiKey) {
      throw new ProviderError(HTTP_STATUS.SERVICE_UNAVAILABLE, "External LLM is not configured");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let response: Response;
    try {
      response = await this.fetchImpl(this.apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          prompt: buildLlmPromptEnvelope(contextSummary, userNote),
        }),
        signal: controller.signal,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new ProviderError(HTTP_STATUS.GATEWAY_TIMEOUT, "External AI provider timed out");
      }
      throw new ProviderError(HTTP_STATUS.BAD_GATEWAY, "External AI provider connection failed");
    } finally {
      clearTimeout(timer);
    }
    if (response.status === HTTP_STATUS.TOO_MANY_REQUESTS) {
      throw new ProviderError(HTTP_STATUS.TOO_MANY_REQUESTS, "External AI quota exceeded");
    }
    if (response.status >= HTTP_STATUS.BAD_REQUEST) {
      throw new ProviderError(HTTP_STATUS.BAD_GATEWAY, "External AI returned an upstream error");
    }
    return validateLlmResponse(targetId, await response.text());
  }
}
