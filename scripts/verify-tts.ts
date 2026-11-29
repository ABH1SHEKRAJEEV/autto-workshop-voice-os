// Cloud readback guardrails. The point is not that Groq works, it is that the
// app behaves honestly when it does not: no key means no request, a rejected key
// costs one request and then backs off, and the browser voice is always the
// fallback. No network call leaves this machine.
import assert from "assert";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/tts/route";

let checks = 0;
function check(name: string, fn: () => Promise<void> | void): Promise<void> {
  return Promise.resolve(fn()).then(() => {
    checks += 1;
    console.log(`[PASS] ${name}`);
  });
}

const STUB_KEY = "gsk_stub_key_for_tts_guardrails_only_1234";
let upstreamCalls = 0;
let upstreamStatus = 200;
let upstreamErrorBody = JSON.stringify({ error: { message: "invalid_api_key" } });
const stubAudio = Buffer.from("RIFF____WAVEfmt stub audio bytes", "utf8");

function installFetchStub(): void {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    assert.ok(
      url.startsWith("https://api.groq.com/openai/v1/audio/speech"),
      `unexpected upstream url: ${url}`
    );
    upstreamCalls += 1;
    if (upstreamStatus !== 200) {
      return new Response(upstreamErrorBody, {
        status: upstreamStatus,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(stubAudio, {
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

async function main(): Promise<void> {
  installFetchStub();

  await check("No Groq key refuses without touching the network", async () => {
    delete process.env.GROQ_API_KEY;
    upstreamCalls = 0;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    const body = (await res.json()) as { ok: boolean; reason: string };
    assert.strictEqual(res.status, 503);
    assert.strictEqual(body.ok, false);
    assert.strictEqual(body.reason, "CLOUD_VOICE_NOT_CONFIGURED");
    assert.strictEqual(upstreamCalls, 0, "no key must never call Groq");
  });

  await check("Placeholder key is treated as no key at all", async () => {
    process.env.GROQ_API_KEY = "your_optional_groq_key_here";
    upstreamCalls = 0;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    assert.strictEqual(res.status, 503);
    assert.strictEqual(upstreamCalls, 0);
  });

  await check("Cross-site browser write is refused", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    upstreamCalls = 0;
    const res = await speak("Bay 4821.", "http://evil.example");
    assert.strictEqual(res.status, 403);
    assert.strictEqual(upstreamCalls, 0);
  });

  await check("Empty and oversized spoken text are refused", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    upstreamCalls = 0;
    const empty = await speak("");
    assert.strictEqual(empty.status, 400);
    const long = await speak("x".repeat(241));
    assert.strictEqual(long.status, 400);
    assert.strictEqual(upstreamCalls, 0);
  });

  await check("A usable key returns audio bytes and never leaks the key", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    upstreamCalls = 0;
    upstreamStatus = 200;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("content-type"), "audio/wav");
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepStrictEqual(bytes, stubAudio);
    assert.ok(!bytes.toString("utf8").includes(STUB_KEY), "key leaked in body");
    assert.strictEqual(upstreamCalls, 1);
  });

  await check("A repeated line is served from memory, not the network", async () => {
    upstreamCalls = 0;
    const res = await speak("Bay 4821. Total 1,240 rupaye.");
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get("x-autto-voice"), "cache");
    assert.strictEqual(upstreamCalls, 0, "cache miss would bill a second request");
  });

  await check("A one-time terms acceptance is named, not blamed on the key", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    upstreamCalls = 0;
    upstreamStatus = 400;
    upstreamErrorBody = JSON.stringify({
      error: { code: "model_terms_required", message: "model terms" }
    });
    const res = await speak("Bay 1904 khul gaya.");
    const body = (await res.json()) as { reason: string; error: string };
    assert.strictEqual(res.status, 503);
    assert.strictEqual(body.reason, "CLOUD_VOICE_TERMS_REQUIRED");
    assert.ok(/Orpheus/.test(body.error), "message must name what to accept");
    assert.strictEqual(upstreamCalls, 1);
    upstreamStatus = 200;
    upstreamErrorBody = JSON.stringify({ error: { message: "invalid_api_key" } });
  });

  await check("A rejected key costs one request, then backs off", async () => {
    process.env.GROQ_API_KEY = STUB_KEY;
    upstreamCalls = 0;
    upstreamStatus = 401;
    const first = await speak("Bay 8812 khul gaya.");
    assert.strictEqual(first.status, 503);
    const firstBody = (await first.json()) as { reason: string };
    assert.strictEqual(firstBody.reason, "CLOUD_VOICE_REJECTED");
    assert.strictEqual(upstreamCalls, 1);

    upstreamCalls = 0;
    const second = await speak("Theek kar diya. Total 1,210 rupaye.");
    assert.strictEqual(second.status, 503);
    assert.strictEqual(upstreamCalls, 0, "backoff must skip the network entirely");
  });

  console.log(`\n=== ALL ${checks} CLOUD VOICE CHECKS PASSED ===`);
}

main().catch((error: unknown) => {
  console.error(error);
  console.log(`\n=== CLOUD VOICE CHECKS FAILED AFTER ${checks} PASSES ===`);
  process.exit(1);
});
