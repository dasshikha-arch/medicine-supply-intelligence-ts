/**
 * Defense-in-depth HTTP security headers and explicit CORS allowlist helpers.
 * @module server/securityHeaders
 */

// --- Content Security Policy ---

const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// --- Header Builders ---

/** Build mandatory defense-in-depth security headers for any HTTP route. */
export function buildSecurityHeaders(pathname: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Security-Policy": CSP_POLICY,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-DNS-Prefetch-Control": "off",
    "X-Download-Options": "noopen",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Permitted-Cross-Domain-Policies": "none",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  };

  if (pathname.startsWith("/api/")) {
    headers["Cache-Control"] = "no-store, max-age=0";
  }

  return headers;
}

/** Build explicit CORS headers only when the request origin is allowlisted. */
export function buildCorsHeaders(
  origin: string | undefined,
  allowedOrigins: readonly string[]
): Record<string, string> {
  if (!origin) {
    return {};
  }

  const normalized = origin.replace(/\/+$/, "");
  if (!allowedOrigins.includes(normalized)) {
    return {};
  }

  return {
    "Access-Control-Allow-Origin": normalized,
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}
