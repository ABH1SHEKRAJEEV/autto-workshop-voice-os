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

The container runs the Next.js standalone build as a non-root user (uid 1001) and writes its JSON database to `/tmp/.autto-data`, so the image stays read-only. The default image fetches nothing at build time: no Google Fonts, no CDN, no registry access beyond the base image and npm packages. A judge can build offline.

### Optional: offline neural Hindi voice

```bash
npm run demo            # starts the stack and verifies the Hindi voice
npm run demo -- --build # rebuild images first
```

`npm run demo` starts Docker Desktop if it is not running, brings up the `neural-tts` profile, waits for the sidecar, and fails loudly with the actual voice name if the wrong one answers. Underneath it is the same one command:

```bash
docker compose --profile neural-tts up --build
```

Adds one internal-only service, `tts` (no host port), running a native Hindi Piper voice (VITS on onnxruntime, CPU, no PyTorch). It exists because the three voices a plain Windows machine ships are all `en-US`, which reads the shop's Hinglish like a screen reader. The profile is opt-in so the default `docker compose up --build` stays a sub-minute build with no ML downloads.

- Two ~63 MB Hindi voices (`hi_IN` pratham and priyamvada) are downloaded once, at build time, pinned to the commit that added them. No `HF_TOKEN` and no API key, by design. `PIPER_VOICE` picks the voice; the default is pratham (male), priyamvada (female) is the other. `GET /api/tts` reports the loaded voice, so the menu title and `npm run demo` can name it rather than assume it.
- The voices are baked into the `tts` image, so runtime is 100% offline.
- Only `autto` publishes a port. `GET /api/tts` probes the sidecar's `/health` with a 300 ms budget; if the profile is off, Docker DNS fails in milliseconds and the console says `Browser TTS`, not a fake `Neural active`.
- While the voice loads, the menu reads `Hindi voice warming up...` and the app re-polls. Readback never blocks on it: the browser voice speaks until the sidecar answers `ready: true`.
- Voice attribution and licence: voices from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices), `hi_IN` pratham and priyamvada (medium). Their model cards record the training dataset as **CC BY-NC-SA 4.0**, so this voice is for the demo and research use, not for commercial resale. `piper-tts` is GPL-3.0 and runs only inside the sidecar container, which the app reaches over HTTP. `tts-service/server.py` and `hinglish_normalizer.py` are MIT. Spoken text is normalised to Devanagari in `hinglish_normalizer.py`; nothing is stored or logged.
- Why Piper and not a transformer TTS: the earlier `Indus-Labs/indus-pocket-tts` (CC-BY-4.0) was rewritten because it read any unmapped Latin word with an English accent ("kam hua" came out "kem hua"). Piper's Hindi voices are monolingual, so the normaliser maps shop vocabulary into Devanagari instead of leaving brands in Latin.

### Zero-Key Guarantee

No `.env` file, no API key, no manual step. The app boots and works end to end on the deterministic Hinglish engine:

- Groq NLU is the optional context pass. With no `GROQ_API_KEY`, the header badge reports `Local Hinglish Engine (API Key Not Set)` and every scripted command still parses locally.
- Readback voices are optional. The `voice` menu offers `Neural: Piper Hindi (Local)` when the `neural-tts` profile is running, `Cloud: Groq Orpheus` when a `GROQ_API_KEY` exists, and otherwise nothing but the ranked browser voice. The labels come from a `/health` probe, never from an environment variable, so no badge claims a voice that is not there. One failed request latches the server voice off for the session instead of retrying on every command.
- Twilio WhatsApp Cloud dispatch is optional. With no credentials, the customer receipt drawer and wa.me link handle delivery.
- Every rupee figure is computed in `src/lib/billingEngine.ts`. Never by the LLM, and never in the browser.

## 4. Verifiable Wispr Flow Integration

Wispr Flow has no public API. It types into whatever field holds focus, so AUTTO integrates at the dictation contract rather than pretending to have a vendor SDK.

- **Wake word.** Say `hey auto`, `hey autto` or `otto` and the bar starts listening with no screen touch, then hands off to the 2.8s silence commit. The passive listener is armed by default, can be switched off with the `otto` toggle, uses the browser speech service, and stops during spoken readback. The speech service transcribes the brand as "hey auto" as often as "autto", so both are accepted; bare "auto" is not, because this page is used on auto-rickshaws all day.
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
npm run test:all   # 6 core + 6 E2E + 31 stress + 16 guardrail + 13 readback + 6 wake + 3 database + 4 speech checks
npm run build
```

Coverage includes RTO and phone fuzzing, spoken quantity extraction, cross-clause noun retention, GST line invariants, idempotent WhatsApp settlement, locked merchant VPA, real QR encoding, database crash recovery, prompt injection, noise rejection, invalid phone rejection and unpriced custom jobs.

## 7. Architecture

| Path | Responsibility |
| --- | --- |
| `src/lib/intentParser.ts` | Deterministic Hinglish parser first, Groq context NLU as the optional pass, one 6-action contract behind both |
| `src/lib/billingEngine.ts` | GST inclusive splits, udhaar balances, voice undo (never touched by the LLM) |
| `src/lib/upiGenerator.ts` | Server-locked NPCI UPI URI and a real scannable QR (qrcode-generator) |
| `src/lib/db.ts` | JSON workshop database, seed floor, history recall briefing |
| `src/lib/ttsEngine.ts` | Earcons, ranked browser voice, neural or cloud readback under one echo guard, one-failure latch |
| `src/app/api/tts/route.ts` | `GET` voice probe; `POST` sidecar then cloud then 503, cached per provider, key stays server-side |
| `tts-service/` | Optional CPU sidecar: Piper Hindi voices, Devanagari normaliser, FastAPI, no host port, no secrets |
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
