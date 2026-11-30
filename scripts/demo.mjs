// One command to put the demo on screen, and to prove which voice is speaking.
//
//   npm run demo              start the stack, verify the Hindi voice
//   npm run demo -- --build   rebuild images first
//   npm run demo -- --expect=priyamvada
//
// Docker Desktop on Windows stops itself after a while, and a demo where the
// voice silently falls back to the browser is worse than no demo. This script
// starts the daemon if it has to, waits for the sidecar, and fails loudly when
// the voice that answers is not the voice you expected.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const args = process.argv.slice(2);
const wantsBuild = args.includes("--build");
const expectArg = args.find((a) => a.startsWith("--expect="));
const EXPECTED_VOICE = (expectArg ? expectArg.split("=")[1] : process.env.PIPER_VOICE || "pratham").toLowerCase();

const DOCKER_DESKTOP = "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe";
const APP_URL = "http://localhost:3000";
const PROBE_URL = `${APP_URL}/api/tts`;

function log(message) {
  console.log(`[demo] ${message}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function run(commandLine, options = {}) {
  return spawnSync(commandLine, {
    stdio: options.capture ? "pipe" : "inherit",
    encoding: "utf8",
    shell: true
  });
}

function dockerUp() {
  const result = run("docker version --format {{.Server.Version}}", { capture: true });
  return result.status === 0;
}

async function ensureDocker() {
  if (dockerUp()) {
    log("docker daemon is running");
    return;
  }

  if (process.platform === "win32" && existsSync(DOCKER_DESKTOP)) {
    log("docker daemon is down, starting Docker Desktop");
    const child = spawn(DOCKER_DESKTOP, [], { detached: true, stdio: "ignore" });
    child.unref();
  } else {
    log("docker daemon is down. Start Docker, then run this again.");
    process.exit(1);
  }

  for (let attempt = 1; attempt <= 60; attempt += 1) {
    await sleep(3000);
    if (dockerUp()) {
      log(`docker daemon up after ${attempt * 3}s`);
      return;
    }
  }

  log("docker daemon did not come up within 180s.");
  process.exit(1);
}

async function probe() {
  try {
    const response = await fetch(PROBE_URL, { cache: "no-store" });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function main() {
  await ensureDocker();

  const composeLine = `docker compose --profile neural-tts up -d${wantsBuild ? " --build" : ""}`;
  log(composeLine);
  const compose = run(composeLine);
  if (compose.status !== 0) {
    log("docker compose failed. Fix the build before demoing.");
    process.exit(1);
  }

  let status = null;
  for (let attempt = 1; attempt <= 60; attempt += 1) {
    status = await probe();
    if (status && status.activeBackend === "ELEVENLABS_CLOUD") break;
    if (status && status.activeBackend === "INDUS_LOCAL" && status.indusReady) break;
    if (attempt % 5 === 0) {
      const state = status ? status.activeBackend : "no answer yet";
      log(`waiting for the voice (${state})`);
    }
    await sleep(2000);
  }

  if (
    !status ||
    (status.activeBackend !== "INDUS_LOCAL" &&
      status.activeBackend !== "ELEVENLABS_CLOUD")
  ) {
    log(`the app is up but no voice is available. Backend: ${status ? status.activeBackend : "unknown"}`);
    if (status?.localVoiceError) log(`voice error: ${status.localVoiceError}`);
    log("Check: docker compose --profile neural-tts logs tts");
    process.exit(1);
  }

  // The cloud voice has no local sidecar to name, so it is checked by name here.
  if (status.activeBackend === "ELEVENLABS_CLOUD") {
    console.log("");
    log(`ready: ${APP_URL}`);
    log("voice: ElevenLabs cloud voice (local Pi voice stays on standby)");
    log("the pill names whichever voice actually speaks, never the one configured");
    log("stop with: docker compose --profile neural-tts down");
    return;
  }

  const voice = (status.localVoice || "").toLowerCase();
  if (!voice) {
    log("the app answered, but this build has no voice name to check.");
    log("Rebuild once: npm run demo -- --build");
    process.exit(1);
  }
  if (!voice.includes(EXPECTED_VOICE)) {
    log(`wrong voice loaded: "${status.localVoice || "unknown"}", expected ${EXPECTED_VOICE}.`);
    log("Set PIPER_VOICE in docker-compose.yml and run npm run demo -- --build");
    process.exit(1);
  }

  console.log("");
  log(`ready: ${APP_URL}`);
  log(`voice: ${status.localVoice}`);
  log("open tools, then voice, to confirm the menu says Neural: Piper Hindi (Local)");
  log("stop with: docker compose --profile neural-tts down");
}

main().catch((error) => {
  log(String(error));
  process.exit(1);
});
