import type { NextRequest } from "next/server";

/**
 * Rejects cross-site browser writes against the local workshop APIs.
 *
 * Requests without an Origin header (curl, judge scripts, container health
 * checks) are allowed, because only browsers attach Origin. Requests whose
 * Origin host differs from the Host header are refused, so a malicious page in
 * the judge's browser cannot mutate the demo database behind their back.
 */
export function isTrustedBrowserRequest(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;

  const host = req.headers.get("host");
  if (!host) return false;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const CROSS_SITE_REJECTION = {
  ok: false as const,
  error:
    "Cross-site request rejected. Open the AUTTO console directly at http://localhost:3000."
};

/**
 * Sliding-window limiter, one bucket per client key. The map holds at most one
 * entry per client and resets wholesale past 1000 clients, so a spoofed
 * x-forwarded-for cannot grow it without bound.
 */
export function createRateLimiter(
  limit: number,
  windowMs = 60_000
): (clientKey: string) => boolean {
  const buckets = new Map<string, number[]>();

  return (clientKey: string): boolean => {
    if (buckets.size > 1000) buckets.clear();
    const now = Date.now();
    const stamps = (buckets.get(clientKey) || []).filter(
      (stamp) => stamp > now - windowMs
    );
    if (stamps.length >= limit) {
      buckets.set(clientKey, stamps);
      return false;
    }
    stamps.push(now);
    buckets.set(clientKey, stamps);
    return true;
  };
}
