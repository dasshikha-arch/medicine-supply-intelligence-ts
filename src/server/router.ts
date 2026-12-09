/**
 * DI-friendly HTTP router enforcing security headers, CORS, auth, rate limits, and Zod validation.
 * @module server/router
 */

import type { SupplyStateStore } from "../domain/stateStore.js";
import { HTTP_STATUS } from "../shared/constants.js";
import { AppError, NotFoundError, ValidationError } from "../shared/errors.js";
import {
  ExplainRequestSchema,
  SurgeRequestSchema,
  TransferActionRequestSchema,
} from "../shared/schemas.js";
import type { ServerConfig } from "./config.js";
import {
  assertOperatorAuth,
  getHeader,
  jsonResponse,
  parseJsonBody,
  type RouterRequest,
  type RouterResponse,
} from "./httpHelpers.js";
import { extractClientIp, SlidingWindowRateLimiter } from "./rateLimit.js";
import { buildCorsHeaders, buildSecurityHeaders } from "./securityHeaders.js";
import type { ExternalLlmClient } from "./services/llmClient.js";
import type { StaticAssetCache } from "./staticCache.js";
import { serveStaticAsset } from "./staticHandler.js";

export type { RouterRequest, RouterResponse };

/** Dependencies injected into SupplyRouter. */
export interface RouterDeps {
  readonly config: ServerConfig;
  readonly store: SupplyStateStore;
  readonly staticCache: StaticAssetCache;
  readonly rateLimiter: SlidingWindowRateLimiter;
  readonly llmClient: ExternalLlmClient;
}

/** Pure HTTP router for all Medicine Supply Intelligence endpoints and static assets. */
export class SupplyRouter {
  private readonly deps: RouterDeps;
  private activeRequests = 0;

  /** Bind router dependencies once at startup. */
  public constructor(deps: RouterDeps) {
    this.deps = deps;
  }

  // --- Request Entry & Guards ---

  /** Handle an incoming HTTP request with security, rate-limit, and concurrency guards. */
  public async handle(req: RouterRequest): Promise<RouterResponse> {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const baseHeaders = {
      ...buildSecurityHeaders(pathname),
      ...buildCorsHeaders(getHeader(req.headers, "origin"), this.deps.config.allowedOrigins),
    };

    if (req.method === "OPTIONS") {
      return { status: HTTP_STATUS.NO_CONTENT, headers: baseHeaders, body: Buffer.alloc(0) };
    }

    const guardRejection = this.checkRateAndConcurrency(req, baseHeaders);
    if (guardRejection) {
      return guardRejection;
    }

    this.activeRequests += 1;
    try {
      return await this.dispatch(req, pathname, baseHeaders);
    } catch (err: unknown) {
      const code = err instanceof AppError ? err.statusCode : HTTP_STATUS.BAD_GATEWAY;
      const msg = err instanceof AppError ? err.message : "Unexpected server error";
      return jsonResponse(code, { error: msg }, baseHeaders);
    } finally {
      this.activeRequests -= 1;
    }
  }

  /** Enforce per-IP sliding-window rate limits and server concurrency ceiling. */
  private checkRateAndConcurrency(
    req: RouterRequest,
    baseHeaders: Record<string, string>
  ): RouterResponse | null {
    const clientIp = extractClientIp(getHeader(req.headers, "x-forwarded-for"), req.remoteAddress);
    const rate = this.deps.rateLimiter.check(clientIp);
    if (!rate.allowed) {
      return jsonResponse(
        HTTP_STATUS.TOO_MANY_REQUESTS,
        { error: "Rate limit exceeded. Please retry later." },
        { ...baseHeaders, "Retry-After": String(rate.retryAfterSec) }
      );
    }

    if (this.activeRequests >= this.deps.config.maxConcurrentRequests) {
      const busy = { error: "Server busy; try again shortly." };
      return jsonResponse(HTTP_STATUS.SERVICE_UNAVAILABLE, busy, baseHeaders);
    }

    return null;
  }

  // --- API & Static Dispatch ---

  /** Route a validated request to API endpoints or memory-cached static assets. */
  private async dispatch(
    req: RouterRequest,
    pathname: string,
    baseHeaders: Record<string, string>
  ): Promise<RouterResponse> {
    if (pathname.startsWith("/api/")) {
      return this.dispatchApi(req, pathname, baseHeaders);
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      const err = { error: "Method not allowed" };
      return jsonResponse(HTTP_STATUS.METHOD_NOT_ALLOWED, err, baseHeaders);
    }

    return serveStaticAsset(this.deps.staticCache, req, pathname, baseHeaders);
  }

  /** Dispatch read and write API requests to typed handlers. */
  private async dispatchApi(
    req: RouterRequest,
    pathname: string,
    baseHeaders: Record<string, string>
  ): Promise<RouterResponse> {
    const isRead = req.method === "GET" || req.method === "HEAD";
    const isHead = req.method === "HEAD";

    if (pathname === "/api/health" || pathname === "/api/dashboard") {
      if (!isRead) {
        const denied = { error: "Method denied" };
        return jsonResponse(HTTP_STATUS.METHOD_NOT_ALLOWED, denied, baseHeaders);
      }

      const data =
        pathname === "/api/health"
          ? { status: "ok", service: "medicine-supply-intelligence-ts" }
          : this.deps.store.getSnapshot();

      return jsonResponse(HTTP_STATUS.OK, data, baseHeaders, isHead);
    }

    if (req.method !== "POST") {
      return jsonResponse(HTTP_STATUS.METHOD_NOT_ALLOWED, { error: "Method denied" }, baseHeaders);
    }

    return this.dispatchPostApi(req, pathname, baseHeaders);
  }

  /** Dispatch POST API mutations and AI explainability requests. */
  private async dispatchPostApi(
    req: RouterRequest,
    pathname: string,
    baseHeaders: Record<string, string>
  ): Promise<RouterResponse> {
    if (pathname === "/api/transfers/approve" || pathname === "/api/transfers/reject") {
      return this.handleTransferAction(req, pathname.endsWith("/approve"), baseHeaders);
    }

    if (pathname === "/api/simulate/surge") {
      return this.handleSurgeSimulation(req, baseHeaders);
    }

    if (pathname === "/api/simulate/reset") {
      assertOperatorAuth(req.headers, this.deps.config.operatorApiToken);
      return jsonResponse(HTTP_STATUS.OK, this.deps.store.reset(), baseHeaders);
    }

    if (pathname === "/api/explain") {
      return this.handleExplain(req, baseHeaders);
    }

    throw new NotFoundError("API endpoint not found");
  }

  // --- POST Endpoint Handlers ---

  /** Validate and execute a transfer approval or rejection mutation. */
  private handleTransferAction(
    req: RouterRequest,
    isApprove: boolean,
    baseHeaders: Record<string, string>
  ): RouterResponse {
    assertOperatorAuth(req.headers, this.deps.config.operatorApiToken);

    const parsed = TransferActionRequestSchema.safeParse(parseJsonBody(req));
    if (!parsed.success) {
      throw new ValidationError("Invalid proposal_id payload");
    }

    const snap = isApprove
      ? this.deps.store.approveTransfer(parsed.data.proposal_id)
      : this.deps.store.rejectTransfer(parsed.data.proposal_id);

    return jsonResponse(HTTP_STATUS.OK, snap, baseHeaders);
  }

  /** Validate and execute a demand surge simulation mutation. */
  private handleSurgeSimulation(
    req: RouterRequest,
    baseHeaders: Record<string, string>
  ): RouterResponse {
    assertOperatorAuth(req.headers, this.deps.config.operatorApiToken);

    const parsed = SurgeRequestSchema.safeParse(parseJsonBody(req));
    if (!parsed.success) {
      throw new ValidationError("Invalid surge simulation parameters");
    }

    const { facility_id, medicine_id, multiplier } = parsed.data;
    const snap = this.deps.store.simulateSurge(facility_id, medicine_id, multiplier);

    return jsonResponse(HTTP_STATUS.OK, snap, baseHeaders);
  }

  /** Handle deterministic or optional LLM-enhanced explanation requests. */
  private async handleExplain(
    req: RouterRequest,
    baseHeaders: Record<string, string>
  ): Promise<RouterResponse> {
    const parsed = ExplainRequestSchema.safeParse(parseJsonBody(req));
    if (!parsed.success) {
      throw new ValidationError("Invalid explanation request payload");
    }

    const baseExp = this.deps.store.getSnapshot().explanations[parsed.data.target_id];
    if (!baseExp) {
      throw new NotFoundError("Decision target not found");
    }

    if (!parsed.data.use_llm) {
      return jsonResponse(HTTP_STATUS.OK, baseExp, baseHeaders);
    }

    const llmExp = await this.deps.llmClient.generateExplanation(
      parsed.data.target_id,
      JSON.stringify(baseExp),
      parsed.data.user_note
    );

    return jsonResponse(HTTP_STATUS.OK, llmExp, baseHeaders);
  }
}
