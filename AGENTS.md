# Agent instructions: AUTTO

A local, hands-free job-card and billing app for one Indian garage. A mechanic speaks
Hindi or Hinglish, the app edits the job card, splits paid and udhaar, and opens a
WhatsApp receipt with a real UPI QR. Next.js app plus an optional Piper Hindi sidecar.

## Before any change

- Say what you are about to change and why, in one or two sentences.
- Change only what the task needs. No drive-by refactors, no tidy-ups you were not asked for.
- If the intent is unclear, ask. Do not guess at money behaviour.

## Done means, in this order

1. `npx tsc --noEmit` is clean.
2. `npm run test:all` passes (85 assertions today, plus 48 voice checks in the image build).
3. `npm run build` succeeds.
4. UI changes: load `http://localhost:3000` in the browser and look at the result.
   Type checks do not prove a page renders or a voice plays.

## Hard rules

- The judged repo is public and pushed: reviewers open it and run one command. Never
  commit a key, a `.env`, or workshop data. The port is published as `3000:3000` for
  that same review, which is the one reason the loopback rule no longer applies.
- Only the `autto` service publishes a host port (`3000:3000`). The `tts` sidecar uses
  `expose: ["8001"]` and never a host port, so nothing but the app is reachable.
- No keys, no `.env` values, and no `HF_TOKEN` may become required. Zero-key boot is a
  product feature, not a fallback.
- Zero em dashes anywhere. No `lucide-react` and no icon libraries; icons live in
  `src/components/icons/AuttoIcons.tsx`.
- Strict TypeScript: no `any`, no `@ts-ignore`.
- No new dependency without asking. The allowlist is in `scripts/verify-guardrails.ts`
  and adding one is a deliberate decision, not a convenience.
- Treat `src/lib/billingEngine.ts` and the money half of `src/lib/intentParser.ts` as
  frozen. If a change must touch them, explain the rupee effect first.
- Voice order is ElevenLabs, then local Piper, then Groq Orpheus, then browser. Keep all
  four branches. ElevenLabs is the best sounding and the least dependable, so a rejected
  key, an unpaid plan, or a network failure falls through to Piper rather than failing the
  readback, and the pill names whichever voice actually spoke.
- `ELEVENLABS_API_KEY` stays optional, server side, and out of the client bundle. Free
  plans cannot call library voices over the API, so the default is a premade voice and
  `ELEVENLABS_VOICE_ID` overrides it. Keys live in `.env.local` and `.env` on this
  machine, both ignored; never in Dockerfile, compose, or source.
- The sidecar normalises Latin to Devanagari itself. Do not add that mapping to the
  Next route.

## The demo numbers are the spec

Seed shop khata 350, repair total 1240, undo 1210, bill 600 paid and 610 udhaar.
That leaves 810 on KL-07-CD-4821 and 960 for the shop, including the seeded 150 on 8812.
`scripts/verify-task1.ts` and `scripts/verify-e2e.ts` assert this chain. If you change
money code, these must still pass unchanged, or you have broken the demo.

## Where things live

- `src/app/api/voice-command/route.ts`: utterance in, job card mutated, readback out.
- `src/lib/intentParser.ts`: deterministic parser first, Groq NLU as the optional pass.
- `src/lib/billingEngine.ts`: GST, settlement, udhaar. Money lives here.
- `src/lib/db.ts`: one JSON file, atomic write, refuses to start on a corrupt file.
- `src/lib/ttsEngine.ts`: sidecar first, browser voice last. Never claim a voice that
  did not actually play.
- `tts-service/`: Piper Hindi sidecar. `server.py`, `hinglish_normalizer.py`.

## Verifying the demo stack

`npm run demo` starts Docker Desktop if needed, brings up the profile, and names the
voice that is really loaded. If it reports a voice you did not expect, stop and fix
that before claiming anything works. `npm run demo -- --build` rebuilds first.

## Report after every change

Changed files, the command you ran and what it printed, what you did not check, and the
next smallest step. No claim of "works" without a command that proves it.
