import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CROSS_SITE_REJECTION,
  isTrustedBrowserRequest
} from "@/lib/requestGuard";

/*
 * Optional cloud readback. The browser voice on a plain Windows machine is
 * three en-US system voices, so the shop instruction sounds like a screen
 * reader. Groq already powers the optional NLU pass, so this route reuses the
 * same GROQ_API_KEY instead of adding a secret or a dependency.
 *
 * Contract: POST { text } -> audio bytes, or a JSON refusal. The key never
 * leaves the server and is never echoed. With no key the client keeps the
 * ranked browser voice, so the zero-key boot promise survives.
 */

const CLOUD_VOICE_NOT_CONFIGURED = "CLOUD_VOICE_NOT_CONFIGURED";
const CLOUD_VOICE_REJECTED = "CLOUD_VOICE_REJECTED";
const CLOUD_VOICE_TERMS_REQUIRED = "CLOUD_VOICE_TERMS_REQUIRED";
const CLOUD_VOICE_UNAVAILABLE = "CLOUD_VOICE_UNAVAILABLE";
const CLOUD_VOICE_BAD_REQUEST = "CLOUD_VOICE_BAD_REQUEST";

const MAX_SPOKEN_CHARS = 240;
const MAX_CLOUD_CALLS_PER_MINUTE = 40;

/** Groq serves one English speech model today; the older one is decommissioned. */
const SPEECH_ATTEMPTS: Array<{ model: string; voice: string }> = [
  { model: "canopylabs/orpheus-v1-english", voice: "troy" }
];

type SpeechAttempt = (typeof SPEECH_ATTEMPTS)[number];

// A rejected key must cost one request, not one per command.
let cloudVoiceDisabledUntil = 0;
let workingAttempt: SpeechAttempt | null = null;

// The demo repeats the same five lines, so repeat audio never leaves the box.
const audioCache = new Map<string, { body: ArrayBuffer; contentType: string }>();
const MAX_CACHED_LINES = 24;

const callBuckets = new Map<string, number[]>();

function readGroqKey(): string | null {
  const key = process.env.GROQ_API_KEY;
  if (!key || key === "your_optional_groq_key_here" || key.length <= 20) {
    return null;
  }
  return key;
}

function withinRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const stamps = (callBuckets.get(clientKey) || []).filter((t) => t > windowStart);
  if (stamps.length >= MAX_CLOUD_CALLS_PER_MINUTE) return false;
  stamps.push(now);
  callBuckets.set(clientKey, stamps);
  return true;
}

function refusal(
  status: number,
  reason: string,
  error: string
): NextResponse {
  return NextResponse.json({ ok: false, reason, error }, { status });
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

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isTrustedBrowserRequest(request)) {
    return NextResponse.json(CROSS_SITE_REJECTION, { status: 403 });
  }

  const key = readGroqKey();
  if (!key) {
    return refusal(
      503,
      CLOUD_VOICE_NOT_CONFIGURED,
      "No Groq key on this machine. Readback stays on the browser voice."
    );
  }

  if (Date.now() < cloudVoiceDisabledUntil) {
    return refusal(
      503,
      CLOUD_VOICE_REJECTED,
      "Cloud readback paused after a rejected key. Browser voice is speaking."
    );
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
      "Too many cloud readback requests. Browser voice is speaking."
    );
  }

  const cached = audioCache.get(text);
  if (cached) {
    return new NextResponse(cached.body, {
      status: 200,
      headers: {
        "Content-Type": cached.contentType,
        "Content-Length": String(cached.body.byteLength),
        "X-Autto-Voice": "cache"
      }
    });
  }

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

      if (audioCache.size >= MAX_CACHED_LINES) {
        const oldest = audioCache.keys().next().value;
        if (oldest !== undefined) audioCache.delete(oldest);
      }
      audioCache.set(text, { body, contentType });

      return new NextResponse(body, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(body.byteLength),
          "X-Autto-Voice": attempt.model
        }
      });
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
