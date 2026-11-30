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
| Zero-key boot | The app runs with no `.env`. Optional Groq, ElevenLabs and Twilio paths are skipped, and the UI reports the mode instead of pretending. |
| Input caps | Every request body is validated by Zod with length and range limits. `utterance` is capped at 600 characters. |
| Rate limiting | In-memory sliding window on every mutating route: 30 requests per minute for voice and workshop actions, 20 for WhatsApp, 40 for readback, keyed by client IP. Resets on restart and is per container. |
| Loopback-only publish | `docker-compose.yml` publishes `127.0.0.1:3000:3000`, so an unauthenticated API is not reachable from the venue Wi-Fi. Changing that line requires adding authentication first. |
| Response headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy` (microphone only, camera, geolocation, payment and usb denied), and a production Content-Security-Policy that blocks remote script origins, objects, off-site form posts and framing, and allows `blob:` media for the fetched readback only. `X-Powered-By` is disabled. |
| Non-root containers | The app image runs as `nextjs`, uid 1001, with a read-only application directory. The voice sidecar runs as `piper`, uid 10002, and publishes no host port. |
| Atomic local data | The JSON database is written to a temp file and renamed, created mode `0600` because it holds customer names and phones. A truncated file is refused and kept as `workshop-db.json.corrupt-<ts>`, never silently reseeded. |
| No invented prices | A price reaches the bill only when that number was actually spoken. Both optional model passes share the same guard (`guardUnspokenPrices`), and arithmetic stays in `billingEngine.ts`. |
| Deterministic money | All totals, GST splits and udhaar balances are computed in `src/lib/billingEngine.ts`, never by an LLM and never in the browser. |

## Known Accepted Risks

- The three mutating endpoints are unauthenticated by design, so a judge can demo without a login. Do not expose this container to the public internet. It is a single-user demo.
- The workshop database is a JSON file under `AUTTO_DATA_DIR`. Writes are atomic and happen after any network await, but there is no transaction or multi-process lock. One container, one writer is the assumption.
- Seed customers are synthetic. Any resemblance to a real phone number is coincidental.
- Dependencies: `zod` is on 4.6.7 and `next` on 14.2.35. `npm audit --omit=dev` now reports only the Next.js advisories that clear in 15/16, a breaking major that is not safe to adopt before submission. Each one is either unused here or unreachable:
  - Image Optimizer (remote patterns, disk cache, DoS): the optimizer is disabled outright (`images.unoptimized`).
  - Rewrites, middleware, i18n, server actions, custom servers, CSP nonces: none are used.
  - RSC deserialization DoS: the port is loopback-only, so the only client is the local browser.
  - PostCSS: `overrides` pins the tree to postcss 8.5.34, which clears the four PostCSS advisories. Build-time only in any case.

## Reporting

This is a hackathon submission, not a supported product. Open an issue in the repository if you find something that breaks the claims above.
