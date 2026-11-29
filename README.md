# AUTTO: Hands-Free Workshop Job-Card, Vehicle History DB & WhatsApp Billing OS

Built for the **Scaler x Wispr Flow Hackathon** (India Runs on Voice, Track 4: Small Business).

## 1. The Real-World Problem

Walk into any neighbourhood two-wheeler or auto-rickshaw workshop in India and you will see a mechanic with both hands coated in black engine oil inside an open gearbox. Touching a phone or keyboard mid-repair is impossible, so spare parts (Rs 40 cables, Rs 80 oil top-ups), diagnostic findings and customer credit (udhaar) stay in memory until closing time. Small billables are lost, and when the same vehicle returns months later there is zero record of what failed or what repair was postponed.

## 2. What AUTTO Does

Wearing a Bluetooth neckband, the mechanic speaks naturally in Hinglish while working. AUTTO turns that speech into structured workshop records:

1. **Vehicle check-in and spoken history recall.** "Gaadi KL-07-4821, customer number 98470-12345". AUTTO normalizes the plate, indexes the 4-digit short code and speaks back what failed last visit.
2. **Mid-repair diagnosis and part logging.** "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye, do spark plug 180 rupaye aur mobil oil 420 daala". The 2.8s silence bar commits with no Enter key, resolves Hinglish slang across 26 SKUs and 160+ aliases, and computes exact GST totals in deterministic TypeScript.
3. **WhatsApp report, bill and UPI settlement.** "4821 ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar". AUTTO archives the job into the vehicle history, updates cumulative udhaar, opens the customer receipt drawer with a wa.me link and a server-locked NPCI UPI QR.

## 3. One-Command Docker Quickstart

```bash
docker compose up --build
```

Open http://localhost:3000. Health probe: http://localhost:3000/api/health

The container runs the Next.js standalone build as a non-root user (uid 1001) and writes its JSON database to `/tmp/.autto-data`, so the image stays read-only. The image fetches nothing at build time: no Google Fonts, no CDN, no registry access beyond the base image and npm packages. A judge can build offline.

### Zero-Key Guarantee

No `.env` file, no API key, no manual step. The app boots and works end to end on the deterministic Hinglish engine:

- Gemini NLU is optional. With no `GEMINI_API_KEY`, the header badge reports `Local Hinglish Engine (API Key Not Set)` and every command still parses locally.
- Cloud readback is optional. With a `GROQ_API_KEY`, the `voice` menu offers `cloud: Groq Orpheus` for the spoken confirmation. With no key, or a rejected one, the readback falls back to the ranked browser voice and says nothing it did not do.
- Twilio WhatsApp Cloud dispatch is optional. With no credentials, the customer receipt drawer and wa.me link handle delivery.
- Every rupee figure is computed in `src/lib/billingEngine.ts`. Never by the LLM, and never in the browser.

## 4. Verifiable Wispr Flow Integration

Wispr Flow has no public API. It types into whatever field holds focus, so AUTTO integrates at the dictation contract rather than pretending to have a vendor SDK.

- **Wake word.** Say `hey otto` or `otto` and the bar starts listening with no screen touch, then hands off to the 2.8s silence commit. The passive listener is opt-in per session, uses the browser speech service, and stops during spoken readback.
- **Permanently armed bar.** The voice bar self-focuses, and 2.8s of silence commits the command with no keyboard press. Typed text waits for Enter, so reading what you typed can never submit it.
- **Measured, not claimed.** The console counts physical keydowns and insertion deltas. A finished utterance that lands with 0 or 1 keystrokes and 8+ characters in one burst is labelled `OS_DICTATION_BURST`; typed text is labelled `MANUAL_TYPED`. Each command prints `Source: ... | keystrokes | burst chars | words | latency`, so anyone can verify the claim in the UI or DevTools.
- **Vocabulary pack.** `wispr-flow-dictionary.csv` is import-ready for Flow Dictionary (headerless desktop bulk import, 19 `misspelling,correction` rows plus 3 single-column vocabulary entries, every row within Flow's 60-character first-column limit). It covers the 22 Hinglish workshop terms and the seeded RTO plates.
- **Snippets pack.** `wispr-flow-snippets.json` is import-ready for Flow Snippets (a JSON array of `name` and `text` objects only), turning four short triggers into full job-card sentences.
- **Command Mode edits.** `Edit Last` reloads the previous utterance, pauses the silence commit and selects the text, so a Flow Command Mode correction can rewrite it before resubmission.
- **Browser mic fallback.** Chrome and Edge users can also use the in-page mic, locked to `en-IN` so Hinglish stays in Latin script.

## 5. Five-Step Demo Flow

1. Open the app. The header shows the runtime mode pill and `Shop Khata: Rs 350`.
2. Dictate or click `1. CHECK HISTORY` for KL-07-CD-4821 and hear the returning-vehicle briefing (last visit Rs 1240, prior udhaar Rs 200).
3. Click `2. LOG REPAIR` for carburettor, brake shoe, spark plugs and oil. The job card lands on **Rs 1240** (180 labour + 280 + 360 + 420 parts) with the GST split and udhaar untouched.
4. Click `3. VOICE UNDO`, then `Edit Last` to show a Command Mode style correction. The oil drops 420 to 390, so the job total becomes **Rs 1210**.
5. Click `4. WHATSAPP BILL`, then review the WhatsApp receipt drawer and UPI QR. Rs 600 collected leaves Rs 610 on this job, so `Shop Khata` shows **Rs 960** (610 new + 200 prior on 4821, plus the seeded 150 on 8812) with a UPI reminder link for the debtor.

Failure recovery is demoable too: `Test Noise` (under `tools`) rejects garage static with zero database writes, a malformed customer number is refused instead of overwriting a stored phone, and an unpriced custom job asks for the rupee amount.

## 6. Verification

```bash
npm run test:all   # 6 core + 6 E2E + 31 stress + 11 guardrail + 8 cloud voice checks
npm run build
```

Coverage includes RTO and phone fuzzing, spoken quantity extraction, cross-clause noun retention, GST line invariants, idempotent WhatsApp settlement, locked merchant VPA, QR determinism, prompt injection, noise rejection, invalid phone rejection and unpriced custom jobs.

## 7. Architecture

| Path | Responsibility |
| --- | --- |
| `src/lib/intentParser.ts` | Gemini or Groq structured NLU, shape-coerced, with a deterministic Hinglish fallback and a 6-action contract |
| `src/lib/billingEngine.ts` | GST inclusive splits, udhaar balances, voice undo (never touched by the LLM) |
| `src/lib/upiGenerator.ts` | Server-locked NPCI UPI URI and deterministic 25x25 QR matrix |
| `src/lib/db.ts` | JSON workshop database, seed floor, history recall briefing |
| `src/lib/ttsEngine.ts` | Earcons, ranked browser voice, optional cloud readback under one echo guard |
| `src/app/api/tts/route.ts` | Cloud readback proxy: key stays server-side, cached, backs off on a rejected key |
| `src/lib/requestGuard.ts` | Rejects cross-site writes against the local APIs |
| `src/app/api/voice-command/route.ts` | Voice action dispatch plus zero-write recovery paths |
| `src/app/api/vehicles/route.ts` | Floor state plus `runtimeCapabilities` (booleans only, no secrets) |
| `src/components/VoiceCommandConsole.tsx` | Armed voice bar, input provenance, browser mic, Command Mode entry |
| `src/components/UdhaarLedgerDrawer.tsx` | Daily khata, debtor list, per-customer UPI reminders |

## 8. Security Posture

See [`SECURITY.md`](SECURITY.md) for the full threat model. In short:

- `POST` requests whose `Origin` host differs from the request `Host` are rejected with 403, so a malicious page cannot drive the judge's local instance. Requests without `Origin` (curl, scripts, container health checks) still pass.
- Production responses carry a Content-Security-Policy, `nosniff`, `X-Frame-Options: DENY` and a referrer policy. `X-Powered-By` is disabled.
- The three mutating endpoints are unauthenticated by design for a judge demo. Do not expose the container to the public internet.
- Dependencies: `next` 14.2.35 and `zod` 4.6.7 clear the critical Server Actions and Zod memory advisories. The remaining Next advisory targets the Image Optimizer, which is disabled (`images.unoptimized`) because AUTTO ships no remote images.

Licensed under MIT. See [`LICENSE`](LICENSE).

## 9. Known Limitations

- Wispr Flow cannot be started by a web page. The human presses the Flow hotkey or the neckband button; everything after that is automatic.
- Browser mic support depends on Chrome or Edge. Other browsers see the button disabled with an explanatory tooltip.
- The workshop database is a JSON file for demo portability. There is no multi-user authentication layer.
