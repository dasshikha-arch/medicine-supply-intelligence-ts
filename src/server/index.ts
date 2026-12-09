/**
 * Thin Node.js HTTP server entry point with bounded request-body streaming,
 * Slowloris timeouts, and graceful shutdown handling.
 * @module server/index
 */

import http from "node:http";
import { SupplyStateStore } from "../domain/stateStore.js";
import {
  HTTP_STATUS,
  MAX_JSON_BODY_BYTES,
  SERVER_HEADERS_TIMEOUT_MS,
  SERVER_KEEP_ALIVE_TIMEOUT_MS,
  SERVER_REQUEST_TIMEOUT_MS,
} from "../shared/constants.js";
import { loadServerConfig } from "./config.js";
import { logger } from "./logger.js";
import { SlidingWindowRateLimiter } from "./rateLimit.js";
import { SupplyRouter } from "./router.js";
import { ExternalLlmClient } from "./services/llmClient.js";
import { StaticAssetCache } from "./staticCache.js";

// --- Request Body Streaming ---

/** Stream request body up to MAX_JSON_BODY_BYTES + 1 to prevent unbounded RAM usage. */
function readBoundedBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on("data", (chunk: Buffer) => {
      total += chunk.byteLength;
      if (total <= MAX_JSON_BODY_BYTES + 1) {
        chunks.push(chunk);
      }
    });

    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", (err) => reject(err));
  });
}

// --- Server Lifecycle ---

/** Register SIGINT and SIGTERM handlers for clean connection draining. */
function registerGracefulShutdown(server: http.Server): void {
  const shutdown = (signal: string): void => {
    logger.info("Shutting down MedPulse server", { signal });
    server.close(() => {
      process.exit(0);
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

/** Start the production Medicine Supply Intelligence HTTP server. */
export function startServer(): http.Server {
  const config = loadServerConfig();

  const router = new SupplyRouter({
    config,
    store: new SupplyStateStore(),
    staticCache: new StaticAssetCache(config.staticDir),
    rateLimiter: new SlidingWindowRateLimiter(
      config.rateLimitRequests,
      config.rateLimitWindowSec
    ),
    llmClient: new ExternalLlmClient(
      config.llmApiUrl,
      config.llmApiKey,
      config.llmModel,
      config.llmTimeoutMs
    ),
  });

  const server = http.createServer(async (req, res) => {
    try {
      const body = await readBoundedBody(req);
      const result = await router.handle({
        method: req.method ?? "GET",
        url: req.url ?? "/",
        headers: req.headers,
        body,
        remoteAddress: req.socket.remoteAddress,
      });

      res.writeHead(result.status, result.headers);
      res.end(result.body);
    } catch {
      res.writeHead(HTTP_STATUS.BAD_GATEWAY, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Internal server error" }));
    }
  });

  // Harden socket timeouts against slow-read / Slowloris DoS patterns.
  server.requestTimeout = SERVER_REQUEST_TIMEOUT_MS;
  server.headersTimeout = SERVER_HEADERS_TIMEOUT_MS;
  server.keepAliveTimeout = SERVER_KEEP_ALIVE_TIMEOUT_MS;

  server.listen(config.port, config.host, () => {
    logger.info("MedPulse Supply Intelligence server listening", {
      host: config.host,
      port: config.port,
    });
  });

  registerGracefulShutdown(server);
  return server;
}

if (process.env.NODE_ENV !== "test") {
  startServer();
}
