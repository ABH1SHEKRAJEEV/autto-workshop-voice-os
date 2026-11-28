"use client";

import { VoiceActionType } from "@/types/autto";

export type WorkshopEarconType =
  | "EARCON_BAY_CHECKIN"
  | "EARCON_PART_LOGGED"
  | "EARCON_VOICE_UNDO"
  | "EARCON_WHATSAPP_SENT"
  | "EARCON_ERROR_BUZZ";

type EchoGuardListener = (isLocked: boolean) => void;

const ECHO_GUARD_TAIL_MS = 400; // PAT-04 post-speech reverb decay buffer
const MAX_TTS_LOCK_WATCHDOG_MS = 9000; // Safety release if browser TTS stalls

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

function selectPreferredIndianVoice(
  voices: SpeechSynthesisVoice[],
  preferHindi: boolean
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  if (preferHindi) {
    const hindiExact = voices.find(
      (v) =>
        v.lang.toLowerCase().includes("hi-in") ||
        v.lang.toLowerCase() === "hi" ||
        v.name.toLowerCase().includes("hindi") ||
        v.name.toLowerCase().includes("lekha")
    );
    if (hindiExact) return hindiExact;
  }

  const indianEnglish = voices.find(
    (v) =>
      v.lang.toLowerCase().includes("en-in") ||
      v.name.toLowerCase().includes("rishi") ||
      v.name.toLowerCase().includes("india")
  );
  if (indianEnglish) return indianEnglish;

  return voices[0] || null;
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
  setEchoGuardState(true);

  const releaseLockWithTail = () => {
    clearGuardTimers();
    tailTimer = setTimeout(() => {
      setEchoGuardState(false);
    }, ECHO_GUARD_TAIL_MS);
  };

  watchdogTimer = setTimeout(() => {
    setEchoGuardState(false);
  }, MAX_TTS_LOCK_WATCHDOG_MS);

  try {
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    const preferHindi = params.languageMode !== "ENGLISH";
    utterance.lang = preferHindi ? "hi-IN" : "en-IN";
    utterance.rate = 1.06;
    utterance.pitch = 1.0;

    const voices = getCachedBrowserVoices();
    const chosenVoice = selectPreferredIndianVoice(voices, preferHindi);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }

    utterance.onend = () => {
      releaseLockWithTail();
    };

    utterance.onerror = () => {
      releaseLockWithTail();
    };

    window.speechSynthesis.speak(utterance);
  } catch {
    releaseLockWithTail();
  }
}

export function stopWorkshopSpeech(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  clearGuardTimers();
  setEchoGuardState(false);
}