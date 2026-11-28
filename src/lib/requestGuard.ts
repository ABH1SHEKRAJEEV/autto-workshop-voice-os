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
