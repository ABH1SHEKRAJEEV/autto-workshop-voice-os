import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CROSS_SITE_REJECTION,
  createRateLimiter,
  isTrustedBrowserRequest
} from "@/lib/requestGuard";
import { TtsActiveBackend, TtsStatusResponse } from "@/types/autto";

/*
 * Readback voices, in the order a shop actually prefers them.
 *
 * 1. INDUS_LOCAL: the optional `neural-tts` compose profile, which now runs a
 *    Piper Hindi voice. CPU-only, no key, works with the network off.
 * 2. GROQ_CLOUD: the Orpheus voice behind GROQ_API_KEY, for a machine that has a
 *    key and no sidecar.
 * 3. BROWSER_FALLBACK: the client speaks with the best system voice it has.
 *
 * A set TTS_SERVICE_URL proves nothing: compose sets it even when the neural
 * profile is off. Only GET /api/tts decides, by probing /health.
 */

const CLOUD_VOICE_NOT_CONFIGURED = "CLOUD_VOICE_NOT_CONFIGURED";
const CLOUD_VOICE_REJECTED = "CLOUD_VOICE_REJECTED";
const CLOUD_VOICE_TERMS_REQUIRED = "CLOUD_VOICE_TERMS_REQUIRED";
const CLOUD_VOICE_UNAVAILABLE = "CLOUD_VOICE_UNAVAILABLE";
const CLOUD_VOICE_BAD_REQUEST = "CLOUD_VOICE_BAD_REQUEST";

const MAX_SPOKEN_CHARS = 400;
const ELEVEN_TIMEOUT_MS = 6000;
/** A premade voice, because free plans cannot call library voices over the API. */
const ELEVEN_DEFAULT_VOICE = "EXAVITQu4vr4xnSDxMaL";
const ELEVEN_MODEL = "eleven_multilingual_v2";
const MAX_CLOUD_CALLS_PER_MINUTE = 40;
const SIDECAR_TIMEOUT_MS = 3500;
const SIDECAR_HEALTH_TIMEOUT_MS = 300;

/** Groq serves one English speech model today; the older one is decommissioned. */
const SPEECH_ATTEMPTS: Array<{ model: string; voice: string }> = [
  { model: "canopylabs/orpheus-v1-english", voice: "troy" }
];

type SpeechAttempt = (typeof SPEECH_ATTEMPTS)[number];
type CachedAudio = { body: ArrayBuffer; contentType: string };

// A rejected key must cost one request, not one per command.
let cloudVoiceDisabledUntil = 0;
let workingAttempt: SpeechAttempt | null = null;

// The demo repeats the same five lines, so repeat audio never leaves the box.
// Keyed by provider, so a sidecar line and a cloud line never collide.
const audioCache = new Map<string, CachedAudio>();
const MAX_CACHED_LINES = 32;


function readGroqKey(): string | null {
  const key = process.env.GROQ_API_KEY;
  if (!key || key === "your_optional_groq_key_here" || key.length <= 20) {
    return null;
  }
  return key;
}

function readElevenKey(): string | null {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key || key.length <= 20) return null;
  return key;
}

function readTtsServiceUrl(): string | null {
  const url = process.env.TTS_SERVICE_URL?.trim();
  if (!url) return null;
  return url.replace(/\/+$/, "");
}

const withinRateLimit = createRateLimiter(MAX_CLOUD_CALLS_PER_MINUTE);

function refusal(status: number, reason: string, error: string): NextResponse {
  return NextResponse.json({ ok: false, reason, error }, { status });
}

function audioResponse(entry: CachedAudio, voice: string): NextResponse {
  return new NextResponse(entry.body, {
    status: 200,
    headers: {
      "Content-Type": entry.contentType,
      "Content-Length": String(entry.body.byteLength),
      "X-Autto-Voice": voice,
      "Cache-Control": "no-store"
    }
  });
}

function rememberAudio(cacheKey: string, entry: CachedAudio): void {
  if (audioCache.size >= MAX_CACHED_LINES) {
    const oldest = audioCache.keys().next().value;
    if (oldest !== undefined) audioCache.delete(oldest);
  }
  audioCache.set(cacheKey, entry);
}

/** Spoken text only: one line, no markup, no control characters. */
function sanitizeSpokenText(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[<>{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SPOKEN_CHARS);
}

const SpokenTextSchema = z.object({
  text: z.string().min(1).max(MAX_SPOKEN_CHARS)
});

/**
 * GET /api/tts: which voice is really available right now.
 *
 * The probe is deliberately tiny and timeboxed. When the neural profile is not
 * running, Docker DNS answers ENOTFOUND in a few milliseconds, so this is
 * cheaper than one animation frame.
 */
export async function GET(): Promise<NextResponse<TtsStatusResponse>> {
  const serviceUrl = readTtsServiceUrl();
  let indusReachable = false;
  let indusReady = false;
  let localVoice: string | null = null;
  let localVoiceError: string | null = null;

  if (serviceUrl) {
    try {
      const health = await fetch(`${serviceUrl}/health`, {
        signal: AbortSignal.timeout(SIDECAR_HEALTH_TIMEOUT_MS),
        cache: "no-store"
      });
      indusReachable = true;
      if (health.ok) {
        try {
          const payload = (await health.json()) as {
            ready?: boolean;
            model?: string;
            error?: string | null;
          };
          indusReady = payload?.ready === true;
          localVoice = typeof payload?.model === "string" ? payload.model : null;
          localVoiceError =
            typeof payload?.error === "string" ? payload.error : null;
        } catch {
          indusReady = false;
        }
      }
    } catch {
      indusReachable = false;
      indusReady = false;
    }
  }

  const hasCloudVoice = readGroqKey() !== null;
  const hasElevenLabs = readElevenKey() !== null;
  const activeBackend: TtsActiveBackend = hasElevenLabs
    ? "ELEVENLABS_CLOUD"
    : indusReachable && indusReady
    ? "INDUS_LOCAL"
    : hasCloudVoice
    ? "GROQ_CLOUD"
    : "BROWSER_FALLBACK";

  return NextResponse.json(
    {
      ok: true,
      indusReachable,
      indusReady,
      hasCloudVoice,
      hasElevenLabs,
      activeBackend,
      localVoice,
      localVoiceError
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * Branch 0: ElevenLabs. A rejected or unpaid key must cost one request and then
 * get out of the way, so the local Hindi voice speaks before the shop notices.
 */
let elevenDisabledUntil = 0;

async function tryElevenLabs(text: string): Promise<NextResponse | null> {
  const key = readElevenKey();
  if (!key || Date.now() < elevenDisabledUntil) return null;

  const cacheKey = `eleven|${text}`;
  const cached = audioCache.get(cacheKey);
  if (cached) return audioResponse(cached, "cache");

  const voiceId =
    process.env.ELEVENLABS_VOICE_ID?.trim() || ELEVEN_DEFAULT_VOICE;
  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": key
        },
        body: JSON.stringify({
          text,
          model_id: ELEVEN_MODEL,
          voice_settings: { stability: 0.45, similarity_boost: 0.75 }
        }),
        signal: AbortSignal.timeout(ELEVEN_TIMEOUT_MS),
        cache: "no-store"
      }
    );

    if (upstream.status === 401 || upstream.status === 402) {
      // Bad key, or a free plan asking for a library voice. Stop trying and let
      // the local voice take over instead of failing the readback.
      elevenDisabledUntil = Date.now() + 60_000;
      return null;
    }
    if (!upstream.ok) return null;

    const body = await upstream.arrayBuffer();
    if (body.byteLength === 0) return null;

    const entry: CachedAudio = {
      body,
      contentType:
        upstream.headers.get("content-type")?.split(";")[0] || "audio/mpeg"
    };
    rememberAudio(cacheKey, entry);
    return audioResponse(entry, "elevenlabs");
  } catch {
    return null;
  }
}

/** One attempt at the local sidecar. Returns null so the caller can fall back. */
async function tryIndusSidecar(
  serviceUrl: string,
  text: string
): Promise<NextResponse | null> {
  const cacheKey = `local|${text}`;
  const cached = audioCache.get(cacheKey);
  if (cached) return audioResponse(cached, "cache");

  try {
    const upstream = await fetch(`${serviceUrl}/synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(SIDECAR_TIMEOUT_MS),
      cache: "no-store"
    });

    if (!upstream.ok) return null;

    const body = await upstream.arrayBuffer();
    if (body.byteLength === 0) return null;

    const contentType =
      upstream.headers.get("content-type")?.split(";")[0] || "audio/wav";
    const entry: CachedAudio = { body, contentType };
    rememberAudio(cacheKey, entry);
    return audioResponse(entry, "piper");
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isTrustedBrowserRequest(request)) {
    return NextResponse.json(CROSS_SITE_REJECTION, { status: 403 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return refusal(400, CLOUD_VOICE_BAD_REQUEST, "Body must be JSON.");
  }

  const validated = SpokenTextSchema.safeParse(parsedBody);
  if (!validated.success) {
    return refusal(
      400,
      CLOUD_VOICE_BAD_REQUEST,
      `Spoken text must be 1 to ${MAX_SPOKEN_CHARS} characters.`
    );
  }

  const text = sanitizeSpokenText(validated.data.text);
  if (!text) {
    return refusal(400, CLOUD_VOICE_BAD_REQUEST, "Nothing to speak.");
  }

  const clientKey =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!withinRateLimit(clientKey)) {
    return refusal(
      429,
      CLOUD_VOICE_UNAVAILABLE,
      "Too many readback requests. Browser voice is speaking."
    );
  }

  // Branch 0: the best-sounding voice, when a key is configured.
  const eleven = await tryElevenLabs(text);
  if (eleven) return eleven;

  // Branch 1: the local neural voice, when the profile is running.
  const serviceUrl = readTtsServiceUrl();
  if (serviceUrl) {
    const indus = await tryIndusSidecar(serviceUrl, text);
    if (indus) return indus;
  }

  // Branch 2: the cloud voice, unchanged contract.
  const key = readGroqKey();
  if (!key) {
    return refusal(
      503,
      CLOUD_VOICE_NOT_CONFIGURED,
      "No neural sidecar and no Groq key. Readback stays on the browser voice."
    );
  }

  if (Date.now() < cloudVoiceDisabledUntil) {
    return refusal(
      503,
      CLOUD_VOICE_REJECTED,
      "Cloud readback paused after a rejected key. Browser voice is speaking."
    );
  }

  const groqCacheKey = `groq|${text}`;
  const cached = audioCache.get(groqCacheKey);
  if (cached) return audioResponse(cached, "cache");

  const attempts = workingAttempt
    ? [workingAttempt, ...SPEECH_ATTEMPTS.filter((a) => a.model !== workingAttempt?.model)]
    : SPEECH_ATTEMPTS;

  let lastReason = CLOUD_VOICE_UNAVAILABLE;

  for (const attempt of attempts) {
    try {
      const upstream = await fetch("https://api.groq.com/openai/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`
        },
        body: JSON.stringify({
          model: attempt.model,
          input: text,
          voice: attempt.voice,
          response_format: "wav"
        }),
        signal: AbortSignal.timeout(4500)
      });

      if (upstream.status === 401 || upstream.status === 403) {
        cloudVoiceDisabledUntil = Date.now() + 60_000;
        return refusal(
          503,
          CLOUD_VOICE_REJECTED,
          "The Groq key was rejected. Readback stays on the browser voice."
        );
      }

      if (!upstream.ok) {
        // A one-time terms acceptance is not a broken key, and saying "key
        // rejected" for it would send the user to fix the wrong thing.
        let errorCode = "";
        try {
          const payload = (await upstream.json()) as {
            error?: { code?: string };
          };
          errorCode = payload?.error?.code || "";
        } catch {
          errorCode = "";
        }

        if (errorCode === "model_terms_required") {
          return refusal(
            503,
            CLOUD_VOICE_TERMS_REQUIRED,
            "Accept the Orpheus model terms in the Groq console once, then reload" +
              " this page. Browser voice is speaking until then."
          );
        }

        lastReason = CLOUD_VOICE_UNAVAILABLE;
        continue;
      }

      const body = await upstream.arrayBuffer();
      if (body.byteLength === 0) {
        lastReason = CLOUD_VOICE_UNAVAILABLE;
        continue;
      }

      workingAttempt = attempt;
      const contentType =
        upstream.headers.get("content-type")?.split(";")[0] || "audio/wav";
      const entry: CachedAudio = { body, contentType };
      rememberAudio(groqCacheKey, entry);
      return audioResponse(entry, attempt.model);
    } catch {
      lastReason = CLOUD_VOICE_UNAVAILABLE;
    }
  }

  return refusal(
    502,
    lastReason,
    "Cloud readback failed. Browser voice is speaking instead."
  );
}
