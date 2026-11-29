// Readback guardrails. The point is not that Groq or the local sidecar works, it
// is that the app behaves honestly when either does not: no backend means no
// request, a rejected key costs one request and then backs off, a stopped
// sidecar is named as a fallback rather than a fake badge, and the browser voice
// is always the floor. No network call leaves this machine.
import assert from "assert";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/tts/route";
import { TtsStatusResponse } from "@/types/autto";

let checks = 0;
function check(name: string, fn: () => Promise<void> | void): Promise<void> {
  return Promise.resolve(fn()).then(() => {
    checks += 1;
    console.log(`[PASS] ${name}`);
  });
}

const STUB_KEY = "gsk_stub_key_for_tts_guardrails_only_1234";
const STUB_SIDECAR = "http://tts:8001";

let groqCalls = 0;
let groqStatus = 200;
let groqErrorBody = JSON.stringify({ error: { message: "invalid_api_key" } });
let indusCalls = 0;
let indusStatus = 200;
let healthCalls = 0;
let healthReady = true;
const healthModel = "piper hi_IN (pratham)";

const groqAudio = Buffer.from("RIFF____WAVEfmt stub audio bytes", "utf8");
const indusAudio = Buffer.from("RIFF____WAVEfmt indus sidecar bytes", "utf8");

function installFetchStub(): void {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url === `${STUB_SIDECAR}/health`) {
      healthCalls += 1;
      return new Response(
        JSON.stringify({ ok: true, ready: healthReady, model: healthModel }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" }
        }
      );
    }

    if (url === `${STUB_SIDECAR}/synthesize`) {
      indusCalls += 1;
      if (indusStatus !== 200) {
        return new Response(JSON.stringify({ detail: "model still loading" }), {
          status: indusStatus,
          headers: { "Content-Type": "application/json" }
        });
      }
      return new Response(indusAudio, {
        status: 200,
        headers: { "Content-Type": "audio/wav" }
      });
    }

    assert.ok(
      url.startsWith("https://api.groq.com/openai/v1/audio/speech"),
      `unexpected upstream url: ${url}`
    );
    groqCalls += 1;
    if (groqStatus !== 200) {
      return new Response(groqErrorBody, {
        status: groqStatus,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(groqAudio, {
      status: 200,
      headers: { "Content-Type": "audio/wav" }
    });
  }) as typeof fetch;
}

function speak(text: string, origin?: string): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (origin) headers.origin = origin;
  const request = new NextRequest("http://localhost:3000/api/tts", {
    method: "POST",
    headers,
    body: JSON.stringify({ text })
  });
  return POST(request) as unknown as Promise<Response>;
}

async function status(): Promise<TtsStatusResponse> {
  const response = (await GET()) as unknown as Response;
  return (await response.json()) as TtsStatusResponse;
}

async function main(): Promise<void> {
  installFetchStub();

  // Start from a machine with no sidecar and no key.
  delete process.env.TTS_SERVICE_URL;
  delete process.env.GROQ_API_KEY;

  await check("No Groq key and no sidecar refuses without touching the network", async () => {
    groqCalls = 0;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    const body = (await res.json()) as { ok: boolean; reason: string };
    assert.strictEqual(res.status, 503);
    assert.strictEqual(body.ok, false);
    assert.strictEqual(body.reason, "CLOUD_VOICE_NOT_CONFIGURED");
    assert.strictEqual(groqCalls, 0, "no key must never call Groq");
    assert.strictEqual(indusCalls, 0, "no sidecar must never be called");
  });

  await check("Placeholder key is treated as no key at all", async () => {
    process.env.GROQ_API_KEY = "your_optional_groq_key_here";
    groqCalls = 0;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    assert.strictEqual(res.status, 503);
    assert.strictEqual(groqCalls, 0);
  });

  await check("Cross-site browser write is refused", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    groqCalls = 0;
    const res = await speak("Bay 4821.", "http://evil.example");
    assert.strictEqual(res.status, 403);
    assert.strictEqual(groqCalls, 0);
  });

  await check("Empty and oversized spoken text are refused", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    groqCalls = 0;
    const empty = await speak("");
    assert.strictEqual(empty.status, 400);
    const long = await speak("x".repeat(401));
    assert.strictEqual(long.status, 400);
    assert.strictEqual(groqCalls, 0);
  });

  await check("A usable key returns audio bytes and never leaks the key", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    groqCalls = 0;
    groqStatus = 200;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("content-type"), "audio/wav");
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepStrictEqual(bytes, groqAudio);
    assert.ok(!bytes.toString("utf8").includes(STUB_KEY), "key leaked in body");
    assert.strictEqual(groqCalls, 1);
  });

  await check("A repeated line is served from memory, not the network", async () => {
    groqCalls = 0;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("x-autto-voice"), "cache");
    assert.strictEqual(groqCalls, 0, "cache miss would bill a second request");
  });

  await check("A one-time terms acceptance is named, not blamed on the key", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    groqCalls = 0;
    groqStatus = 400;
    groqErrorBody = JSON.stringify({
      error: { code: "model_terms_required", message: "model terms" }
    });
    const res = await speak("Bay 1904 khul gaya.");
    const body = (await res.json()) as { reason: string; error: string };
    assert.strictEqual(res.status, 503);
    assert.strictEqual(body.reason, "CLOUD_VOICE_TERMS_REQUIRED");
    assert.ok(/Orpheus/.test(body.error), "message must name what to accept");
    assert.strictEqual(groqCalls, 1);
    groqStatus = 200;
    groqErrorBody = JSON.stringify({ error: { message: "invalid_api_key" } });
  });

  await check("Status probe with no sidecar and no key reports the browser voice", async () => {
    delete process.env.TTS_SERVICE_URL;
    delete process.env.GROQ_API_KEY;
    const probe = await status();
    assert.strictEqual(probe.activeBackend, "BROWSER_FALLBACK");
    assert.strictEqual(probe.indusReachable, false);
    assert.strictEqual(probe.hasCloudVoice, false);
  });

  await check("Status probe prefers the sidecar once /health says ready", async () => {
    process.env.TTS_SERVICE_URL = STUB_SIDECAR;
    process.env.GROQ_API_KEY = STUB_KEY;
    healthCalls = 0;
    healthReady = true;
    const probe = await status();
    assert.strictEqual(probe.activeBackend, "INDUS_LOCAL");
    assert.strictEqual(probe.localVoice, "piper hi_IN (pratham)");
    assert.strictEqual(probe.indusReachable, true);
    assert.strictEqual(probe.indusReady, true);
    assert.strictEqual(healthCalls, 1);
  });

  await check("Status probe shows warming, not a fake badge, while weights load", async () => {
    process.env.TTS_SERVICE_URL = STUB_SIDECAR;
    process.env.GROQ_API_KEY = STUB_KEY;
    healthReady = false;
    const probe = await status();
    assert.strictEqual(probe.indusReachable, true);
    assert.strictEqual(probe.indusReady, false);
    assert.strictEqual(probe.activeBackend, "GROQ_CLOUD");
  });

  await check("The sidecar actually speaks the readback and caches it", async () => {
    process.env.TTS_SERVICE_URL = STUB_SIDECAR;
    delete process.env.GROQ_API_KEY;
    groqCalls = 0;
    indusCalls = 0;
    indusStatus = 200;
    const res = await speak("Bay 8812 khul gaya.");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("content-type"), "audio/wav");
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepStrictEqual(bytes, indusAudio);
    assert.strictEqual(indusCalls, 1);
    assert.strictEqual(groqCalls, 0, "a working sidecar must not bill Groq");

    const again = await speak("Bay 8812 khul gaya.");
    assert.strictEqual(again.headers.get("x-autto-voice"), "cache");
    assert.strictEqual(indusCalls, 1);
  });

  await check("A stopped sidecar falls through to Groq, not to a 503", async () => {
    process.env.TTS_SERVICE_URL = STUB_SIDECAR;
    process.env.GROQ_API_KEY = STUB_KEY;
    indusStatus = 503;
    groqCalls = 0;
    indusCalls = 0;
    const res = await speak("Theek kar diya. Total 1,210 rupaye.");
    assert.strictEqual(res.status, 200);
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepStrictEqual(bytes, groqAudio);
    assert.strictEqual(indusCalls, 1);
    assert.strictEqual(groqCalls, 1);
    indusStatus = 200;
  });

  await check("A rejected key costs one request, then backs off", async () => {
    delete process.env.TTS_SERVICE_URL;
    process.env.GROQ_API_KEY = STUB_KEY;
    groqCalls = 0;
    groqStatus = 401;
    const first = await speak("Bay 4821 khul gaya.");
    assert.strictEqual(first.status, 503);
    const firstBody = (await first.json()) as { reason: string };
    assert.strictEqual(firstBody.reason, "CLOUD_VOICE_REJECTED");
    assert.strictEqual(groqCalls, 1);

    groqCalls = 0;
    const second = await speak("Samajh nahi aaya. Dobara bolein.");
    assert.strictEqual(second.status, 503);
    assert.strictEqual(groqCalls, 0, "backoff must skip the network entirely");
    groqStatus = 200;
  });

  console.log(`\n=== ALL ${checks} CLOUD VOICE CHECKS PASSED ===`);
}

main().catch((error: unknown) => {
  console.error(error);
  console.log(`\n=== CLOUD VOICE CHECKS FAILED AFTER ${checks} PASSES ===`);
  process.exit(1);
});
