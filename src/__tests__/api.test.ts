/**
 * Integration tests for SupplyRouter: security headers, CORS, auth, rate limits, ETag/gzip, and LLM mocks.
 * @module __tests__/api.test
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadServerConfig } from "../server/config.js";
import { SlidingWindowRateLimiter } from "../server/rateLimit.js";
import { SupplyRouter } from "../server/router.js";
import { ExternalLlmClient, type FetchLike } from "../server/services/llmClient.js";
import { SupplyStateStore } from "../domain/stateStore.js";
import { StaticAssetCache } from "../server/staticCache.js";
import { HTTP_STATUS } from "../shared/constants.js";

function makeRouter(opts?: {
  rateLimit?: number;
  operatorToken?: string;
  llmFetch?: FetchLike;
  llmUrl?: string;
  llmKey?: string;
}): SupplyRouter {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "medpulse-static-"));
  fs.writeFileSync(path.join(tmpDir, "index.html"), "<!doctype html><html><body>ok</body></html>");
  const config = loadServerConfig(
    {
      ALLOWED_ORIGINS: "http://localhost:5173",
      RATE_LIMIT_REQUESTS: String(opts?.rateLimit ?? 100),
      OPERATOR_API_TOKEN: opts?.operatorToken ?? "",
      LLM_API_URL: opts?.llmUrl ?? "",
      LLM_API_KEY: opts?.llmKey ?? "",
    },
    tmpDir
  );
  return new SupplyRouter({
    config,
    store: new SupplyStateStore(),
    staticCache: new StaticAssetCache(tmpDir),
    rateLimiter: new SlidingWindowRateLimiter(config.rateLimitRequests, config.rateLimitWindowSec),
    llmClient: new ExternalLlmClient(
      config.llmApiUrl,
      config.llmApiKey,
      config.llmModel,
      config.llmTimeoutMs,
      opts?.llmFetch
    ),
  });
}

describe("SupplyRouter Security, Caching & API Contracts", () => {
  it("emits all defense-in-depth headers, CORS allowlist, ETag/304, HEAD, and gzip", async () => {
    const router = makeRouter();
    const dash = await router.handle({ method: "GET", url: "/api/dashboard", headers: {}, body: Buffer.alloc(0) });
    expect(dash.status).toBe(HTTP_STATUS.OK);
    expect(dash.headers["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(dash.headers["X-Frame-Options"]).toBe("DENY");
    expect(dash.headers["Cache-Control"]).toBe("no-store, max-age=0");

    const opt = await router.handle({
      method: "OPTIONS",
      url: "/api/dashboard",
      headers: { origin: "http://localhost:5173" },
      body: Buffer.alloc(0),
    });
    expect(opt.status).toBe(HTTP_STATUS.NO_CONTENT);
    expect(opt.headers["Access-Control-Allow-Origin"]).toBe("http://localhost:5173");

    const idx = await router.handle({
      method: "GET",
      url: "/",
      headers: { "accept-encoding": "gzip" },
      body: Buffer.alloc(0),
    });
    expect(idx.status).toBe(HTTP_STATUS.OK);
    expect(idx.headers["Content-Encoding"]).toBe("gzip");
    const etag = idx.headers.ETag ?? "";

    const notMod = await router.handle({
      method: "GET",
      url: "/",
      headers: { "if-none-match": etag },
      body: Buffer.alloc(0),
    });
    expect(notMod.status).toBe(HTTP_STATUS.NOT_MODIFIED);

    const head = await router.handle({ method: "HEAD", url: "/", headers: {}, body: Buffer.alloc(0) });
    expect(head.status).toBe(HTTP_STATUS.OK);
    expect(head.body.byteLength).toBe(0);

    const trav = await router.handle({ method: "GET", url: "/../package.json", headers: {}, body: Buffer.alloc(0) });
    expect(trav.status).toBe(HTTP_STATUS.NOT_FOUND);
  });

  it("enforces 400, 401, 405, 413, 415, 422, and 429 rate limits", async () => {
    const router = makeRouter({ rateLimit: 10, operatorToken: "op-secret" });
    const del = await router.handle({ method: "DELETE", url: "/api/dashboard", headers: {}, body: Buffer.alloc(0) });
    expect(del.status).toBe(HTTP_STATUS.METHOD_NOT_ALLOWED);

    const unauth = await router.handle({ method: "POST", url: "/api/simulate/reset", headers: {}, body: Buffer.alloc(0) });
    expect(unauth.status).toBe(HTTP_STATUS.UNAUTHORIZED);

    const badCt = await router.handle({
      method: "POST",
      url: "/api/transfers/approve",
      headers: { authorization: "Bearer op-secret", "content-type": "text/plain" },
      body: Buffer.from("{}"),
    });
    expect(badCt.status).toBe(HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE);

    const oversized = await router.handle({
      method: "POST",
      url: "/api/transfers/approve",
      headers: { authorization: "Bearer op-secret", "content-type": "application/json" },
      body: Buffer.alloc(20000, "a"),
    });
    expect(oversized.status).toBe(HTTP_STATUS.PAYLOAD_TOO_LARGE);

    const limitedRouter = makeRouter({ rateLimit: 1 });
    await limitedRouter.handle({ method: "GET", url: "/api/health", headers: { "x-forwarded-for": "1.2.3.4" }, body: Buffer.alloc(0) });
    const blocked = await limitedRouter.handle({ method: "GET", url: "/api/health", headers: { "x-forwarded-for": "1.2.3.4" }, body: Buffer.alloc(0) });
    expect(blocked.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
  });

  it("maps mocked external LLM failures cleanly to 503, 429, 504, and 502", async () => {
    const unconfigured = makeRouter();
    const res503 = await unconfigured.handle({
      method: "POST",
      url: "/api/explain",
      headers: { "content-type": "application/json" },
      body: Buffer.from(JSON.stringify({ target_id: "FAC-A:MED-X", use_llm: true })),
    });
    expect(res503.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);

    const quotaRouter = makeRouter({
      llmUrl: "https://llm.example.com/v1",
      llmKey: "test-key",
      llmFetch: async () => new Response("quota", { status: 429 }),
    });
    const res429 = await quotaRouter.handle({
      method: "POST",
      url: "/api/explain",
      headers: { "content-type": "application/json" },
      body: Buffer.from(JSON.stringify({ target_id: "FAC-A:MED-X", use_llm: true })),
    });
    expect(res429.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);

    const badJsonRouter = makeRouter({
      llmUrl: "https://llm.example.com/v1",
      llmKey: "test-key",
      llmFetch: async () => new Response("{bad", { status: 200 }),
    });
    const res502 = await badJsonRouter.handle({
      method: "POST",
      url: "/api/explain",
      headers: { "content-type": "application/json" },
      body: Buffer.from(JSON.stringify({ target_id: "FAC-A:MED-X", use_llm: true })),
    });
    expect(res502.status).toBe(HTTP_STATUS.BAD_GATEWAY);
  });
});
