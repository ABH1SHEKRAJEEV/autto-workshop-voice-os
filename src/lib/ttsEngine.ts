"use client";

import { TtsActiveBackend, VoiceActionType } from "@/types/autto";

export type WorkshopEarconType =
  | "EARCON_BAY_CHECKIN"
  | "EARCON_PART_LOGGED"
  | "EARCON_VOICE_UNDO"
  | "EARCON_WHATSAPP_SENT"
  | "EARCON_ERROR_BUZZ";

type EchoGuardListener = (isLocked: boolean) => void;

const ECHO_GUARD_TAIL_MS = 400; // PAT-04 post-speech reverb decay buffer
// Full readbacks run about 18 seconds of audio, so the guard must outlast the
// clip. Releasing early would let the wake word hear our own voice.
const MAX_TTS_LOCK_WATCHDOG_MS = 30000; // Safety release if browser TTS stalls

let isEchoGuardLocked = false;
let tailTimer: ReturnType<typeof setTimeout> | null = null;
let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<EchoGuardListener>();

let sharedAudioCtx: AudioContext | null = null;
let cachedBrowserVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtxClass) {
      sharedAudioCtx = new AudioCtxClass();
    }
  }
  if (sharedAudioCtx && sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay restrictions before first user gesture
    });
  }
  return sharedAudioCtx;
}

function setEchoGuardState(locked: boolean): void {
  if (isEchoGuardLocked === locked) return;
  isEchoGuardLocked = locked;
  listeners.forEach((cb) => cb(isEchoGuardLocked));
}

function clearGuardTimers(): void {
  if (tailTimer) {
    clearTimeout(tailTimer);
    tailTimer = null;
  }
  if (watchdogTimer) {
    clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
}

/**
 * Subscribe React components to the PAT-04 Echo-Guard mute lock state.
 */
export function subscribeEchoGuard(listener: EchoGuardListener): () => void {
  listeners.add(listener);
  listener(isEchoGuardLocked);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Pre-warms Chromium/WebKit speech synthesis voices so the very first spoken readback
 * uses an Indian Hindi (hi-IN) or Indian English (en-IN) voice (MP-03).
 */
export function getCachedBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }

  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) {
    cachedBrowserVoices = immediate;
  }

  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    window.speechSynthesis.onvoiceschanged = () => {
      cachedBrowserVoices = window.speechSynthesis.getVoices();
    };
  }

  return cachedBrowserVoices;
}

/**
 * Synthesizes tactile mechanical workshop earcons using Web Audio API (100% offline).
 */
export function playWorkshopEarcon(earcon: WorkshopEarconType): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playTone = (
    freqHz: number,
    startOffsetSec: number,
    durationSec: number,
    waveType: OscillatorType = "triangle",
    peakGain = 0.14
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = waveType;
    osc.frequency.setValueAtTime(freqHz, now + startOffsetSec);

    gain.gain.setValueAtTime(0.001, now + startOffsetSec);
    gain.gain.exponentialRampToValueAtTime(
      peakGain,
      now + startOffsetSec + 0.015
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + startOffsetSec + durationSec
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + startOffsetSec);
    osc.stop(now + startOffsetSec + durationSec + 0.01);
  };

  if (earcon === "EARCON_BAY_CHECKIN") {
    playTone(520, 0, 0.07, "triangle", 0.13);
    playTone(780, 0.075, 0.09, "triangle", 0.15);
  } else if (earcon === "EARCON_PART_LOGGED") {
    playTone(660, 0, 0.055, "sine", 0.15);
    playTone(880, 0.065, 0.08, "sine", 0.16);
  } else if (earcon === "EARCON_VOICE_UNDO") {
    playTone(580, 0, 0.08, "sawtooth", 0.09);
    playTone(390, 0.085, 0.12, "sawtooth", 0.1);
  } else if (earcon === "EARCON_WHATSAPP_SENT") {
    playTone(523.25, 0, 0.07, "triangle", 0.14);
    playTone(659.25, 0.075, 0.07, "triangle", 0.15);
    playTone(1046.5, 0.15, 0.16, "triangle", 0.18);
  } else if (earcon === "EARCON_ERROR_BUZZ") {
    playTone(220, 0, 0.09, "sawtooth", 0.1);
    playTone(160, 0.11, 0.13, "sawtooth", 0.1);
  }
}

export function getEarconForVoiceAction(
  action: VoiceActionType
): WorkshopEarconType {
  switch (action) {
    case "REGISTER_OR_CHECK_VEHICLE":
    case "SWITCH_ACTIVE_BAY":
      return "EARCON_BAY_CHECKIN";
    case "CORRECTION_UNDO":
      return "EARCON_VOICE_UNDO";
    case "SEND_WHATSAPP_BILL":
      return "EARCON_WHATSAPP_SENT";
    case "UNRECOGNIZED_NOISE":
      return "EARCON_ERROR_BUZZ";
    case "LOG_DIAGNOSIS_AND_PARTS":
    default:
      return "EARCON_PART_LOGGED";
  }
}

// A readback is a shop instruction, not a podcast. Short, slower, and spoken by
// the least synthetic voice the machine actually has. Measured, not assumed:
// Windows often ships only en-US voices, so asking for hi-IN silently landed on
// Microsoft David reading Hinglish at 1.06x, which is the "AI voice" people hear.
const VOICE_PREF_KEY = "autto-speech-voice";

/**
 * Cloud readback is a preference, not a dependency. It lives in the same stored
 * value as the browser voice picker, so choosing it does not add a control.
 * Nothing here runs unless the server reports a usable key.
 */
export const CLOUD_VOICE_ID = "__cloud_voice__";

/**
 * A server voice exists only when GET /api/tts says so. Compose sets
 * TTS_SERVICE_URL even with the neural profile off, so believing an env var here
 * would print "Indus Active" and fire a 503 on every command.
 */
let activeBackend: TtsActiveBackend = "BROWSER_FALLBACK";

// One failed request is enough. After that the browser voice speaks until the
// page reloads or the user picks a voice again, and /api/tts is not touched.
let serverVoiceLatchedOff = false;

export type ReadbackEngine = "piper" | "browser";

function announceReadbackEngine(engine: ReadbackEngine): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ engine: ReadbackEngine }>("autto-readback-source", {
      detail: { engine }
    })
  );
}

export function setActiveTtsBackend(backend: TtsActiveBackend): void {
  const wasFallback = activeBackend === "BROWSER_FALLBACK";
  activeBackend = backend;
  // A failure during warmup must not poison the rest of the session. The moment
  // a probe proves a voice is really there, a latched server voice gets another
  // chance, which is what stops "the menu says Neural but a browser voice
  // speaks" from surviving a rebuild.
  if (backend !== "BROWSER_FALLBACK" && wasFallback) {
    serverVoiceLatchedOff = false;
  }
}

export function getActiveTtsBackend(): TtsActiveBackend {
  return activeBackend;
}

const SERVER_VOICE_TIMEOUT_MS = 4000;
const MAX_CACHED_CLIPS = 12;

function scoreVoice(
  voice: SpeechSynthesisVoice,
  targetLang: "en-IN" | "hi-IN" | "any"
): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase().replace("_", "-");
  let score = 0;

  if (targetLang !== "any" && lang.startsWith(targetLang.slice(0, 2))) score += 120;
  if (lang.includes("in")) score += 40;
  if (/natural|neural|online/.test(name)) score += 60;
  if (/google/.test(name)) score += 50;
  if (/neerja|prabhat|swara|kalpana|aditi|ravi|heera|lekha|rishi/.test(name)) score += 30;
  if (/zira|aria|jenny|sonia|emma/.test(name)) score += 14;
  // The classic Windows male defaults are the most robotic option available.
  if (/david|mark|george|james/.test(name)) score -= 80;
  if (voice.localService) score += 5;
  return score;
}

export function getSpeechVoiceOptions(): Array<{
  name: string;
  lang: string;
  localService: boolean;
}> {
  return getCachedBrowserVoices().map((v) => ({
    name: v.name,
    lang: v.lang,
    localService: v.localService
  }));
}

export function getSelectedSpeechVoiceName(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(VOICE_PREF_KEY) || "";
  } catch {
    return "";
  }
}

export function setSelectedSpeechVoiceName(name: string): void {
  if (typeof window === "undefined") return;
  // Picking a voice again is a deliberate retry, so the cooldown from an old
  // failure is cleared here and nowhere else.
  serverVoiceLatchedOff = false;
  try {
    if (name) window.localStorage.setItem(VOICE_PREF_KEY, name);
    else window.localStorage.removeItem(VOICE_PREF_KEY);
  } catch {
    /* private mode: keep the auto choice */
  }
}

function selectPreferredIndianVoice(
  voices: SpeechSynthesisVoice[],
  preferHindi: boolean,
  text: string
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const explicit = getSelectedSpeechVoiceName();
  if (explicit) {
    const match = voices.find((v) => v.name === explicit);
    if (match) return match;
  }

  // Speak the script the text is actually written in. Roman-script Hinglish read
  // by a Hindi voice is one of the reasons it sounded wrong.
  const devanagari = /[ऀ-ॿ]/.test(text);
  const targetLang: "en-IN" | "hi-IN" | "any" = devanagari
    ? "hi-IN"
    : preferHindi
    ? "en-IN"
    : "en-IN";

  const ranked = [...voices].sort(
    (a, b) => scoreVoice(b, targetLang) - scoreVoice(a, targetLang)
  );
  return ranked[0] || null;
}

// Speak the whole readback. Only a hard cap survives, because the route and the
// sidecar both reject text over 400 characters; 380 leaves room for "Rs" growing
// into "rupaye". Cutting at a sentence boundary keeps the last words readable.
const MAX_SPOKEN_CHARS = 380;

function compactForSpeech(text: string, english: boolean): string {
  const cleaned = text
    // Keep the brackets that carry money, drop the ones that carry part specs:
    // "(Rs 680)" is worth saying, "(4Ah / 5Ah)" and "(NGK / Bosch Standard)" are
    // not, and spoken as units they become nonsense.
    .replace(/\(([^)]*)\)/g, (_m, inner: string) =>
      /(?:rs|inr|rupaye)/i.test(inner) ? ` ${inner} ` : " "
    )
    .replace(/\s+/g, " ")
    .replace(/\s+([.,])/g, "$1")
    .replace(/(^|\s)Rs\.?\s*/g, (_m, lead) => lead + (english ? "rupees " : "rupaye "))
    .replace(/HSN.*$/i, "")
    .trim();

  if (cleaned.length <= MAX_SPOKEN_CHARS) return cleaned;

  const cut = cleaned.slice(0, MAX_SPOKEN_CHARS);
  const sentenceEnd = Math.max(
    cut.lastIndexOf(". "),
    cut.lastIndexOf("? "),
    cut.lastIndexOf("! ")
  );
  const boundary =
    sentenceEnd > 120 ? sentenceEnd + 1 : cut.lastIndexOf(" ");
  return cleaned.slice(0, boundary > 0 ? boundary : MAX_SPOKEN_CHARS).trim();
}

export function getActiveSpeechVoiceName(): string {
  const voices = getCachedBrowserVoices();
  const chosen = selectPreferredIndianVoice(voices, true, "");
  return chosen ? chosen.name : "none available";
}

export function isCloudVoiceSelected(): boolean {
  if (serverVoiceLatchedOff) return false;
  if (activeBackend === "BROWSER_FALLBACK") return false;
  const preference = getSelectedSpeechVoiceName();
  if (preference === CLOUD_VOICE_ID) return true;
  // An explicit browser voice is a choice, not a default. Respect it.
  if (preference) return false;
  // No preference yet: speak with the good voice when one is genuinely there.
  return true;
}

let activeClipAudio: HTMLAudioElement | null = null;
const clipUrlCache = new Map<string, string>();
const clipUrlOrder: string[] = [];

function releaseEchoGuardWithTail(): void {
  clearGuardTimers();
  tailTimer = setTimeout(() => {
    setEchoGuardState(false);
  }, ECHO_GUARD_TAIL_MS);
}

function stopActiveClip(): void {
  if (!activeClipAudio) return;
  const audio = activeClipAudio;
  activeClipAudio = null;
  audio.onended = null;
  audio.onerror = null;
  try {
    audio.pause();
    audio.currentTime = 0;
  } catch {
    /* already detached */
  }
}

function rememberClip(text: string, url: string): void {
  if (clipUrlCache.size >= MAX_CACHED_CLIPS) {
    const oldest = clipUrlOrder.shift();
    if (oldest) {
      const stale = clipUrlCache.get(oldest);
      clipUrlCache.delete(oldest);
      if (stale) URL.revokeObjectURL(stale);
    }
  }
  clipUrlCache.set(text, url);
  clipUrlOrder.push(text);
}

function speakWithBrowserVoice(spokenText: string, preferHindi: boolean): void {
  try {
    announceReadbackEngine("browser");
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.rate = 0.94;
    utterance.pitch = 1.0;

    const voices = getCachedBrowserVoices();
    const chosenVoice = selectPreferredIndianVoice(voices, preferHindi, spokenText);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      // Match the voice, otherwise the engine re-synthesises the wrong way.
      utterance.lang = chosenVoice.lang;
    } else {
      utterance.lang = preferHindi ? "en-IN" : "en-US";
    }

    utterance.onend = () => {
      releaseEchoGuardWithTail();
    };

    utterance.onerror = () => {
      releaseEchoGuardWithTail();
    };

    window.speechSynthesis.speak(utterance);
  } catch {
    releaseEchoGuardWithTail();
  }
}

/**
 * Speak the same line through the local sidecar or Groq, and hand back to the
 * browser voice the moment anything is off: no backend, a stopped sidecar, a
 * rejected key, a slow network, or an Audio element the autoplay policy
 * refuses. The echo guard stays locked across the failover, so the mic never
 * hears either attempt. The first failure latches the server voice off, which is
 * what keeps a stopped sidecar from printing a red 503 on every command.
 */
function speakWithServerVoice(spokenText: string, preferHindi: boolean): void {
  const fallback = () => speakWithBrowserVoice(spokenText, preferHindi);

  if (!isCloudVoiceSelected()) {
    fallback();
    return;
  }

  const playClipUrl = (url: string) => {
    let settled = false;
    const audio = new Audio(url);
    activeClipAudio = audio;

    audio.onended = () => {
      if (settled) return;
      settled = true;
      if (activeClipAudio === audio) activeClipAudio = null;
      releaseEchoGuardWithTail();
    };
    audio.onerror = () => {
      if (settled) return;
      settled = true;
      if (activeClipAudio === audio) activeClipAudio = null;
      clipUrlCache.delete(spokenText);
      fallback();
    };

    audio
      .play()
      .then(() => {
        // Name the engine only after the clip really starts, so the bar cannot
        // credit the sidecar for audio the browser is about to speak instead.
        announceReadbackEngine("piper");
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        if (activeClipAudio === audio) activeClipAudio = null;
        fallback();
      });
  };

  const cachedUrl = clipUrlCache.get(spokenText);
  if (cachedUrl) {
    playClipUrl(cachedUrl);
    return;
  }

  fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: spokenText }),
    signal: AbortSignal.timeout(SERVER_VOICE_TIMEOUT_MS)
  })
    .then(async (response) => {
      if (!response.ok) {
        serverVoiceLatchedOff = true;
        fallback();
        return;
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        serverVoiceLatchedOff = true;
        fallback();
        return;
      }
      const url = URL.createObjectURL(blob);
      rememberClip(spokenText, url);
      playClipUrl(url);
    })
    .catch(() => {
      serverVoiceLatchedOff = true;
      fallback();
    });
}

export function speakWorkshopConfirmation(params: {
  hindiText: string;
  englishText?: string;
  actionType?: VoiceActionType;
  languageMode?: "HINDI" | "ENGLISH";
  muted?: boolean;
}): void {
  if (typeof window === "undefined") return;

  const earcon = params.actionType
    ? getEarconForVoiceAction(params.actionType)
    : "EARCON_PART_LOGGED";

  if (!params.muted) {
    playWorkshopEarcon(earcon);
  }

  if (params.muted || !("speechSynthesis" in window)) {
    return;
  }

  const textToSpeak =
    params.languageMode === "ENGLISH" && params.englishText
      ? params.englishText
      : params.hindiText || params.englishText || "";

  if (!textToSpeak.trim()) return;

  clearGuardTimers();
  window.speechSynthesis.cancel();
  stopActiveClip();
  setEchoGuardState(true);

  watchdogTimer = setTimeout(() => {
    setEchoGuardState(false);
  }, MAX_TTS_LOCK_WATCHDOG_MS);

  const preferHindi = params.languageMode !== "ENGLISH";
  const spokenText = compactForSpeech(textToSpeak, !preferHindi);

  if (preferHindi && isCloudVoiceSelected()) {
    speakWithServerVoice(spokenText, preferHindi);
    return;
  }

  // English mode never reaches the Hindi sidecar. Piper has no English voice,
  // so English text read by it sounds like a speaker with a lisp.
  speakWithBrowserVoice(spokenText, preferHindi);
}

export function stopWorkshopSpeech(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  stopActiveClip();
  clearGuardTimers();
  setEchoGuardState(false);
}