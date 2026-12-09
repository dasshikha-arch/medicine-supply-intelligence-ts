/**
 * Per-IP sliding-window rate limiter supporting X-Forwarded-For headers.
 * @module server/rateLimit
 */

import { MAX_CLIENT_IP_LENGTH } from "../shared/constants.js";

/** Result of evaluating a client IP against the sliding-window rate limit. */
export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly retryAfterSec: number;
}

/** Extract client IP prioritizing the leftmost X-Forwarded-For entry. */
export function extractClientIp(
  forwardedFor: string | string[] | undefined,
  remoteAddress: string | undefined
): string {
  const raw = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
  if (raw) {
    const first = raw.split(",")[0]?.trim();
    if (first) {
      return first.slice(0, MAX_CLIENT_IP_LENGTH);
    }
  }
  return (remoteAddress ?? "unknown").slice(0, MAX_CLIENT_IP_LENGTH);
}

/** Sliding-window in-memory request rate limiter keyed by client IP. */
export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly buckets = new Map<string, number[]>();

  /** Configure maximum requests allowed per IP inside the rolling window. */
  public constructor(maxRequests: number, windowSeconds: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowSeconds * 1000;
  }

  /** Record a request for clientIp and return whether it is allowed. */
  public check(clientIp: string, nowMs: number = Date.now()): RateLimitDecision {
    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(clientIp) ?? [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((this.windowMs - (nowMs - oldest)) / 1000));
      this.buckets.set(clientIp, active);
      return { allowed: false, retryAfterSec };
    }
    active.push(nowMs);
    this.buckets.set(clientIp, active);
    return { allowed: true, retryAfterSec: 0 };
  }

  /** Clear all tracked rate-limit buckets. */
  public reset(): void {
    this.buckets.clear();
  }
}
