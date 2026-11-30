# AI Tool Usage & Architectural Attribution (`AI_USAGE.md`)

## 1. Development Workflow Disclosure

- **System Design & Product Direction:** Conceived and directed by the solo participant for the Scaler x Wispr Flow Hackathon (Track 4: Small Business).
- **AI Assistance During Build:** Used AI coding and review workflows for ideation stress-testing, threat modeling, deterministic state-machine architecture, custom SVG icon authoring, and TypeScript/Next.js implementation.
- **Core Sponsor Technology:** Built around **Wispr Flow Pro** as the primary hands-free dictation layer. Flow exposes no public API, so the integration is the focused voice bar plus a 2.8s silence commit, an import-ready dictionary and snippets pack, and a Command Mode edit path.

## 2. Verifiable Dictation Telemetry vs. Claimed Voice Input

The console never asserts that a dictation tool produced text. It measures:

- physical keydown count per keystroke (`onKeyDown`, printable keys only),
- insertion delta and word count per change event,
- mic state when the browser Recognition API is active.

That evidence produces the input source stamped on every command: `OS_DICTATION_BURST` (0 or 1 keystrokes, 8+ characters inserted in one burst), `BROWSER_MIC`, `MANUAL_TYPED` (2+ keystrokes), or `QUICK_DECK` (button). The API echoes the source and the evidence back in its telemetry envelope, and the UI prints the line so a reviewer can check it. No badge claims a listener that is not running.

Fixed on 2026-11-28: the earlier hardcoded `WISPR_FLOW_PRO` source tag and the static "Listening on Neckband via Wispr Flow" badge were removed. See `README.md` section 4.

## 3. Runtime AI vs. Deterministic Code Boundary (`LOX-02`)

- **NLU Intent & Entity Parsing (`src/lib/intentParser.ts`):** Optional structured-output parsing (Groq `openai/gpt-oss-120b`) paired with a deterministic Hinglish multi-clause parser. Both share the same 6-action contract, including `UNRECOGNIZED_NOISE`. With no key configured, only the deterministic engine runs.
- **Zero LLM Math Guarantee (`src/lib/billingEngine.ts`):** All SKU price lookups, 18%/28% GST inclusive splits, invoice subtotals, voice-undo price overrides and idempotent customer udhaar balances run in deterministic TypeScript, verified by `scripts/verify-task1.ts`, `scripts/verify-e2e.ts` and `scripts/argon-high-stress-test.ts` (31 scenarios).
- **Server-Locked UPI (`LOX-03`):** The merchant VPA and display name come from the server runtime only. Voice utterances and request bodies cannot override them.
- **Optional Cloud Readback (`src/app/api/tts/route.ts`):** Speech synthesis is not a decision. The text spoken is the server-built one-line `shortReadback`, and a Groq key only changes the voice: no key, a rejected key or a failed playback keeps the ranked browser voice, and the key never reaches the browser.

## 4. Recovery Paths That Write Nothing

Three failure modes return a spoken and on-screen correction without touching the database: noise rejection, invalid spoken phone numbers, and unpriced custom jobs. They are covered by stress scenarios 29 to 31.
