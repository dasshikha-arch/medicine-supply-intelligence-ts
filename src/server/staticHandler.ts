/**
 * Static asset response helper supporting SHA-256 ETag, 304 Not Modified, HEAD, and gzip.
 * @module server/staticHandler
 */

import { HTTP_STATUS, STATIC_CACHE_MAX_AGE_SEC } from "../shared/constants.js";
import { NotFoundError } from "../shared/errors.js";
import { getHeader, type RouterRequest, type RouterResponse } from "./httpHelpers.js";
import type { CachedAsset, StaticAssetCache } from "./staticCache.js";

/** Build caching and content headers for a static asset response. */
function buildStaticHeaders(
  asset: CachedAsset,
  baseHeaders: Record<string, string>
): Record<string, string> {
  return {
    ...baseHeaders,
    "Content-Type": asset.contentType,
    ETag: asset.etag,
    "Cache-Control": `public, max-age=${STATIC_CACHE_MAX_AGE_SEC}, must-revalidate`,
    Vary: "Accept-Encoding",
  };
}

/** Serve a pre-cached static asset with ETag validation and optional gzip compression. */
export function serveStaticAsset(
  cache: StaticAssetCache,
  req: RouterRequest,
  pathname: string,
  baseHeaders: Record<string, string>
): RouterResponse {
  const asset = cache.get(pathname);
  if (!asset) {
    throw new NotFoundError("Resource not found");
  }

  const headers = buildStaticHeaders(asset, baseHeaders);
  if (getHeader(req.headers, "if-none-match") === asset.etag) {
    return { status: HTTP_STATUS.NOT_MODIFIED, headers, body: Buffer.alloc(0) };
  }

  const acceptEncoding = (getHeader(req.headers, "accept-encoding") ?? "").toLowerCase();
  const isHead = req.method === "HEAD";

  if (acceptEncoding.includes("gzip")) {
    headers["Content-Encoding"] = "gzip";
    return { status: HTTP_STATUS.OK, headers, body: isHead ? Buffer.alloc(0) : asset.gzipBytes };
  }

  return { status: HTTP_STATUS.OK, headers, body: isHead ? Buffer.alloc(0) : asset.rawBytes };
}
