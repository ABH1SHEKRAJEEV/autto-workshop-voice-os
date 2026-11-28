# Security Posture

AUTTO is a hackathon demo that runs on the judge's own machine. This file states exactly what is and is not defended, so nobody mistakes the demo for a hardened multi-tenant service.

## Threat Model

In scope: a judge running `docker compose up --build` and opening http://localhost:3000, plus a malicious web page that the judge happens to have open in the same browser.

Out of scope: multi-user accounts, internet-facing deployment, tenant isolation, audit logs, backups.

## Controls

| Control | Implementation |
| --- | --- |
| Cross-site write rejection | `src/lib/requestGuard.ts`. Any `POST` whose `Origin` host differs from the `Host` header is rejected with HTTP 403. Requests without `Origin` (curl, scripts, health checks) pass, because only browsers attach it. |
| No secrets in the client | No `NEXT_PUBLIC_` secret keys. `/api/vehicles` returns booleans and the public merchant VPA, never key material. |
| Server-locked merchant VPA | `MERCHANT_UPI_VPA` is read from the server environment only. Voice utterances and request bodies cannot override the payee. |
| Zero-key boot | The app runs with no `.env`. Optional Gemini and Twilio paths are skipped, and the UI reports the mode instead of pretending. |
| Input caps | Every request body is validated by Zod with length and range limits. `utterance` is capped at 600 characters. |
| Rate limiting | In-memory sliding window, 30 requests per minute for voice and 20 for WhatsApp, keyed by client IP. Resets on restart and is per container. |
| Response headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and a production Content-Security-Policy that blocks remote script origins, objects, off-site form posts and framing. `X-Powered-By` is disabled. |
| Non-root container | The Docker image runs as `nextjs`, uid 1001, with a read-only application directory. |
| Deterministic money | All totals, GST splits and udhaar balances are computed in `src/lib/billingEngine.ts`, never by an LLM and never in the browser. |

## Known Accepted Risks

- The three mutating endpoints are unauthenticated by design, so a judge can demo without a login. Do not expose this container to the public internet. It is a single-user demo.
- The workshop database is a JSON file under `AUTTO_DATA_DIR`. There is no concurrency control beyond the in-process write in `src/lib/db.ts`.
- Seed customers are synthetic. Any resemblance to a real phone number is coincidental.
- Dependencies: `zod` is on 4.6.7 and `next` on 14.2.35, which clears the critical Server Actions advisory and the Zod memory advisory. Two advisories remain because they only clear with Next 16, a breaking major that is not safe to adopt before submission:
  - Next Image Optimizer remote patterns: the optimizer is disabled outright (`images.unoptimized`) because AUTTO ships no remote images.
  - PostCSS bundled inside Next: build-time only, never reachable from a request.

## Reporting

This is a hackathon submission, not a supported product. Open an issue in the repository if you find something that breaks the claims above.
