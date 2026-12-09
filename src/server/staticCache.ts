/**
 * In-memory static asset cache with SHA-256 ETag, pre-gzip, and path traversal guard.
 * @module server/staticCache
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ETAG_HEX_LENGTH } from "../shared/constants.js";

const MIME_TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

/** Preloaded static asset stored in memory with raw and gzipped buffers. */
export interface CachedAsset {
  readonly rawBytes: Buffer;
  readonly gzipBytes: Buffer;
  readonly etag: string;
  readonly contentType: string;
}

/** In-memory static file cache preventing disk I/O per request and path traversal. */
export class StaticAssetCache {
  private readonly rootDir: string;
  private readonly assets = new Map<string, CachedAsset>();

  /** Resolve root directory and preload all supported static assets once. */
  public constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
    if (fs.existsSync(this.rootDir) && fs.statSync(this.rootDir).isDirectory()) {
      this.walkDirectory(this.rootDir);
    }
  }

  /** Recursively load allowed file extensions into memory. */
  private walkDirectory(currentDir: string): void {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        this.walkDirectory(fullPath);
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      const contentType = MIME_TYPES[ext];
      if (!contentType) {
        continue;
      }
      const rawBytes = fs.readFileSync(fullPath);
      const digest = crypto
        .createHash("sha256")
        .update(rawBytes)
        .digest("hex")
        .slice(0, ETAG_HEX_LENGTH);
      const relKey = path.relative(this.rootDir, fullPath).split(path.sep).join("/");
      this.assets.set(relKey, {
        rawBytes,
        gzipBytes: zlib.gzipSync(rawBytes),
        etag: `"${digest}"`,
        contentType,
      });
    }
  }

  /** Safely resolve a relative path inside rootDir and return the cached asset. */
  public get(requestPath: string): CachedAsset | null {
    const cleaned = requestPath.replace(/^\/+/, "") || "index.html";
    if (cleaned.includes("..") || cleaned.includes("\\") || cleaned.includes("\0")) {
      return null;
    }
    const resolved = path.resolve(this.rootDir, cleaned);
    if (!resolved.startsWith(this.rootDir + path.sep) && resolved !== this.rootDir) {
      return null;
    }
    const relKey = path.relative(this.rootDir, resolved).split(path.sep).join("/");
    return this.assets.get(relKey) ?? null;
  }
}
