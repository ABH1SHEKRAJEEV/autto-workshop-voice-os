"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CLOUD_VOICE_ID,
  getActiveSpeechVoiceName,
  getSelectedSpeechVoiceName,
  getSpeechVoiceOptions,
  setSelectedSpeechVoiceName
} from "@/lib/ttsEngine";
import {
  NeckbandMicIcon,
  SpeakerReadbackIcon,
  SparkTerminalIcon,
  UndoRewindIcon,
  WaveformPulseIcon
} from "@/components/icons/AuttoIcons";
import { isWakePhrase, joinSpeechResults } from "@/lib/wakeWord";
import {
  InputEvidence,
  InputSourceType,
  TtsActiveBackend,
  VoiceTelemetryEnvelope
} from "@/types/autto";

export interface VoiceCommandConsoleProps {
  activeVehicleRegDisplay: string;
  activeShortCode: string;
  isProcessingCommand: boolean;
  isSpeakingReadback: boolean;
  isModalOpen: boolean;
  lastHindiReadback: string;
  lastEnglishReadback: string;
  latestTelemetry: VoiceTelemetryEnvelope | null;
  /** Server reports a usable Groq key, so cloud readback is on offer. */
  ttsBackend?: TtsActiveBackend;
  /** Model string from the sidecar's /health, shown as a title on the option. */
  ttsVoice?: string | null;
  /** What actually spoke last. Names the engine rather than the availability. */
  readbackEngine?: "piper" | "browser" | null;
  /** The local sidecar answered /health but is still loading weights. */
  ttsWarming?: boolean;
  onExecuteVoiceCommand: (
    utterance: string,
    source: InputSourceType,
    inputEvidence?: InputEvidence
  ) => Promise<void>;
  onReplayLastReadback: () => void;
  onOpenPromptInspector: () => void;
}

interface QuickVoiceSample {
  id: string;
  stepTag: string;
  label: string;
  utterance: string;
  tone: "orange" | "emerald" | "amber" | "crimson";
}

const HANDS_FREE_VOICE_DECK: QuickVoiceSample[] = [
  {
    id: "recall-4821",
    stepTag: "1. CHECK HISTORY",
    label: "Recall Bay 4821 Past Visit",
    utterance: "Gaadi KL-07-CD-4821 check karo, customer number 98470-12345",
    tone: "orange"
  },
  {
    id: "log-parts-4821",
    stepTag: "2. LOG REPAIR",
    label: "Brake Shoe, Oil & Chain Warning",
    utterance:
      "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye, do spark plug 180 rupaye aur mobil oil 420 daala, agli baar chain sprocket badalna padega",
    tone: "orange"
  },
  {
    id: "undo-price-4821",
    stepTag: "3. VOICE UNDO",
    label: "Fix Oil Price (420 to 390)",
    utterance: "Arre galat, mobil oil 420 nahi 390 karo",
    tone: "crimson"
  },
  {
    id: "bill-whatsapp-4821",
    stepTag: "4. WHATSAPP BILL",
    label: "Send Report & Log Udhaar",
    utterance: "4821 ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar",
    tone: "emerald"
  },
  {
    id: "slang-adhoc-4821",
    stepTag: "BONUS · SLANG",
    label: "Guddi Pad & Silencer Welding",
    utterance: "4821 mein guddi pad 340 rupaye aur silencer welding 250 daala",
    tone: "amber"
  },
  {
    id: "switch-8812",
    stepTag: "BONUS · SWITCH BAY",
    label: "Check Auto-Rickshaw 8812",
    utterance: "Gaadi 8812 check karo",
    tone: "amber"
  }
];

// A pause is not a decision. 1.2s cut people off mid-thought, so the bar waits
// long enough for a mechanic to think, and typed text never auto-fires at all.
const AUTO_COMMIT_SILENCE_MS = 2800;
const MIC_RESTART_DELAY_MS = 350;

/*
 * Minimal local typings for the Web Speech API. Chrome and Edge expose it under
 * two different names and TypeScript's DOM lib does not declare it, so these
 * interfaces keep the file free of any-casts.
 */
interface SpeechAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechResultLike {
  readonly length: number;
  isFinal: boolean;
  [index: number]: SpeechAlternativeLike;
}

interface SpeechResultListLike {
  readonly length: number;
  [index: number]: SpeechResultLike;
}

interface SpeechResultEventLike extends Event {
  results: SpeechResultListLike;
  resultIndex: number;
}

interface SpeechErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionLike;

/**
 * A silent failure is the worst failure: the badge said "listening" while Chrome
 * had already given up. Every error the speech service can raise now becomes a
 * sentence a mechanic can act on.
 */
function describeMicFailure(error?: string): string | null {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "Mic blocked. Open the padlock in the address bar, allow Microphone, then press Mic again.";
    case "audio-capture":
      return "No microphone found. Windows Settings, Sound, Input: pick your neckband, then press Mic again.";
    case "network":
      return "Chrome's speech service is unreachable. It needs internet; a VPN or firewall can block it. Wispr Flow still works.";
    case "language-not-supported":
      return "This browser has no speech model for en-IN. Use Chrome or Edge, or dictate with Wispr Flow.";
    case "aborted":
      return null;
    case "no-speech":
      return null;
    default:
      return error ? `Mic stopped: ${error}.` : null;
  }
}

interface SpeechCapableWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructorLike;
  webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
}

export function VoiceCommandConsole({
  activeVehicleRegDisplay,
  activeShortCode,
  isProcessingCommand,
  isSpeakingReadback,
  isModalOpen,
  lastHindiReadback,
  lastEnglishReadback,
  latestTelemetry,
  ttsBackend = "BROWSER_FALLBACK",
  ttsVoice = null,
  readbackEngine = null,
  ttsWarming = false,
  onExecuteVoiceCommand,
  onReplayLastReadback,
  onOpenPromptInspector
}: VoiceCommandConsoleProps) {
  const [inputText, setInputText] = useState("");
  const [autoCommitEnabled, setAutoCommitEnabled] = useState(true);
  const [countdownPercent, setCountdownPercent] = useState(0);
  const [detectedSource, setDetectedSource] =
    useState<InputSourceType>("MANUAL_TYPED");
  const [pendingEvidence, setPendingEvidence] = useState<InputEvidence>({
    keystrokeCount: 0,
    burstCharDelta: 0,
    wordCount: 0
  });
  const [isEditingLast, setIsEditingLast] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  // Wake word, deck and tools are opt-in so a first-timer sees one primary action.
  // Armed by default: a wake word nobody switched on is not a wake word.
  const [wakeEnabled, setWakeEnabled] = useState(false);
  const [wakeSupported, setWakeSupported] = useState(false);
  const [showDeck, setShowDeck] = useState(true);
  const [showTools, setShowTools] = useState(false);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [voiceOptions, setVoiceOptions] = useState<
    Array<{ name: string; lang: string; localService: boolean }>
  >([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [autoVoice, setAutoVoice] = useState("");

  const inputRef = useRef<HTMLInputElement | null>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const keystrokeCountRef = useRef(0);
  const previousLengthRef = useRef(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // True while the user wants the mic session alive, so a natural pause or a
  // no-speech event restarts recognition instead of silently ending it.
  const micSessionRef = useRef(false);
  const wakeRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeEnabledRef = useRef(false);
  const lastWakeAtRef = useRef(0);
  const detectionRef = useRef<{
    source: InputSourceType;
    evidence: InputEvidence;
  }>({
    source: "MANUAL_TYPED",
    evidence: { keystrokeCount: 0, burstCharDelta: 0, wordCount: 0 }
  });

  const resetInputTracking = () => {
    keystrokeCountRef.current = 0;
    previousLengthRef.current = 0;
    detectionRef.current = {
      source: "MANUAL_TYPED",
      evidence: { keystrokeCount: 0, burstCharDelta: 0, wordCount: 0 }
    };
  };

  // Keep voice bar armed when no modal or other input is focused (PON-03)
  useEffect(() => {
    if (isModalOpen || isSpeakingReadback) return;
    const focusTimer = setTimeout(() => {
      if (inputRef.current && document.activeElement?.tagName !== "INPUT") {
        inputRef.current.focus();
      }
    }, 180);
    return () => clearTimeout(focusTimer);
  }, [activeShortCode, isSpeakingReadback, isModalOpen]);

  // Browser mic fallback: Chrome/Edge only, forced to en-IN so Hinglish stays
  // in Latin script and matches the deterministic parser (hi-IN returns Devanagari).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const speechWindow = window as SpeechCapableWindow;
    const RecognitionCtor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setMicSupported(false);
      // A disabled button with no reason is a dead end. Say what to use instead.
      setMicNotice(
        "This browser has no speech engine. Chrome or Edge can use the built-in mic, or dictate with Wispr Flow."
      );
      return;
    }

    setMicSupported(true);
    setWakeSupported(true);
    const recognition = new RecognitionCtor();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.continuous = true;

    recognition.onresult = (event: SpeechResultEventLike) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      const cleanTranscript = transcript.replace(/\s+/g, " ").trimStart();
      const words = cleanTranscript.trim()
        ? cleanTranscript.trim().split(/\s+/).filter(Boolean).length
        : 0;

      previousLengthRef.current = cleanTranscript.length;
      detectionRef.current = {
        source: "BROWSER_MIC",
        evidence: {
          keystrokeCount: keystrokeCountRef.current,
          burstCharDelta: 0,
          wordCount: words
        }
      };
      setDetectedSource("BROWSER_MIC");
      setPendingEvidence(detectionRef.current.evidence);
      setInputText(cleanTranscript);
    };
    recognition.onerror = (event: { error?: string }) => {
      const notice = describeMicFailure(event?.error);
      if (notice) setMicNotice(notice);

      // A missing permission, a missing device, a blocked speech service or a
      // bad language are real stops. Anything else (no-speech, aborted, network
      // hiccup) should keep the session alive instead of dropping it.
      const fatal =
        event?.error === "not-allowed" ||
        event?.error === "service-not-allowed" ||
        event?.error === "audio-capture" ||
        event?.error === "language-not-supported" ||
        event?.error === "network";
      if (fatal) {
        micSessionRef.current = false;
        setIsListeningMic(false);
      }
    };
    recognition.onend = () => {
      if (!micSessionRef.current) {
        setIsListeningMic(false);
        return;
      }
      // Chrome ends a recognition pass at the first natural pause. Restart it so
      // thinking for a moment never costs the user their session.
      window.setTimeout(() => {
        if (!micSessionRef.current) return;
        try {
          recognition.start();
        } catch {
          /* already started or disposed */
        }
      }, MIC_RESTART_DELAY_MS);
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
      recognitionRef.current = null;
    };
  }, []);

  // Echo-Guard (PAT-04): the mic must never hear our own spoken readback.
  useEffect(() => {
    if (isSpeakingReadback && isListeningMic) {
      micSessionRef.current = false;
      recognitionRef.current?.stop();
      setIsListeningMic(false);
    }
  }, [isSpeakingReadback, isListeningMic]);

  // Wake word: "hey otto" / "otto" / "autto". A separate passive recognizer, so
  // the mechanic never touches glass. Deliberately not bare "auto": that word is
  // spoken constantly in a garage (auto-rickshaw), and this page has to stay
  // trustworthy in a noisy bay.
  /**
   * Opens the device once before handing over to the speech service, so "no mic"
   * and "no permission" are reported as themselves instead of as silence.
   */
  const beginMicSession = () => {
    const recognition = recognitionRef.current;
    if (!recognition || isSpeakingReadback || micSessionRef.current) return;

    const begin = () => {
      if (micSessionRef.current) return;
      try {
        micSessionRef.current = true;
        recognition.start();
        setIsListeningMic(true);
        setMicNotice(null);
      } catch {
        micSessionRef.current = false;
        setIsListeningMic(false);
        setMicNotice(
          "The speech engine did not start. Press Mic once more, and make sure Chrome or Edge has microphone permission."
        );
      }
    };

    const devices = navigator.mediaDevices;
    if (!devices || typeof devices.getUserMedia !== "function") {
      begin();
      return;
    }

    devices
      .getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((track) => track.stop());
        begin();
      })
      .catch(() => {
        micSessionRef.current = false;
        setIsListeningMic(false);
        setMicNotice(
          "No microphone permission or no device. Allow Microphone in the padlock menu and pick an input in Windows Sound settings, then press Mic again."
        );
      });
  };

  const startListeningSession = () => {
    beginMicSession();
    inputRef.current?.focus();
  };

  useEffect(() => {
    wakeEnabledRef.current = wakeEnabled;
  }, [wakeEnabled]);

  // The mic must not open before the visitor touches the page. Chrome's speech
  // service uploads audio to Google, and everything else here works offline, so
  // the first gesture arms the wake word and the toggle can still turn it off.
  useEffect(() => {
    if (wakeEnabled || !wakeSupported) return;
    const arm = () => {
      setWakeEnabled(true);
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
    window.addEventListener("pointerdown", arm);
    window.addEventListener("keydown", arm);
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
    // wakeEnabled stays out of the deps on purpose: toggling it off must not
    // re-arm on the next click, or the off switch would be a lie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wakeSupported]);

  // A mic problem that has been fixed should not keep shouting. The sentence
  // stays long enough to read, then the bar goes back to its normal state.
  useEffect(() => {
    if (!micNotice) return;
    const timer = window.setTimeout(() => setMicNotice(null), 12000);
    return () => window.clearTimeout(timer);
  }, [micNotice]);

  useEffect(() => {
    if (!micSupported) return;
    const load = () => {
      setVoiceOptions(getSpeechVoiceOptions());
      setAutoVoice(getActiveSpeechVoiceName());
      setSelectedVoice(getSelectedSpeechVoiceName());
    };
    load();
    const timer = window.setTimeout(load, 900);
    return () => window.clearTimeout(timer);
  }, [micSupported]);

  useEffect(() => {
    if (!wakeSupported) return;
    const speechWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructorLike;
      webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
    };
    const Ctor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Ctor) return;

    if (
      !wakeEnabled ||
      isSpeakingReadback ||
      isProcessingCommand ||
      isModalOpen ||
      isListeningMic
    ) {
      wakeRecognitionRef.current?.abort?.();
      wakeRecognitionRef.current = null;
      return;
    }

    const wake = new Ctor();
    wake.lang = "en-IN";
    wake.interimResults = true;
    wake.continuous = true;

    const handlePass = (event: SpeechResultEventLike) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        parts.push(event.results[i][0].transcript);
      }
      // Words arrive in separate result slots, so they must be joined with a
      // space. Gluing them together ("hey" + "autto" = "heyautto") is why the
      // phrase never matched.
      const heard = joinSpeechResults(parts);
      if (!isWakePhrase(heard)) return;
      if (Date.now() - lastWakeAtRef.current < 2000) return;
      lastWakeAtRef.current = Date.now();

      // Chrome allows one recognition session at a time, so the passive listener
      // hands the microphone over before the confident session starts.
      try {
        wake.abort();
      } catch {
        /* already stopped */
      }
      wakeRecognitionRef.current = null;
      startListeningSession();
    };

    wake.onerror = (event: { error?: string }) => {
      const notice = describeMicFailure(event?.error);
      if (notice) setMicNotice(notice);
      const fatal =
        event?.error === "not-allowed" ||
        event?.error === "service-not-allowed" ||
        event?.error === "audio-capture" ||
        event?.error === "language-not-supported" ||
        event?.error === "network";
      if (fatal) {
        setWakeEnabled(false);
      }
    };

    wake.onresult = handlePass;
    wake.onend = () => {
      if (!wakeEnabledRef.current) return;
      window.setTimeout(() => {
        if (!wakeEnabledRef.current) return;
        try {
          wake.start();
        } catch {
          /* disposed or already running */
        }
      }, 400);
    };

    try {
      wake.start();
    } catch {
      /* permission not granted yet */
    }
    wakeRecognitionRef.current = wake;

    return () => {
      wake.onresult = null;
      wake.onend = null;
      wake.onerror = null;
      try {
        wake.abort();
      } catch {
        /* already stopped */
      }
      wakeRecognitionRef.current = null;
    };
  }, [wakeEnabled, wakeSupported, isSpeakingReadback, isProcessingCommand, isModalOpen, isListeningMic]);

  // Hands-free silence auto-commit with Echo-Guard lock (PAT-01, PAT-04).
  // Typed text is excluded: someone reading what they typed should never have it
  // submitted out from under them. Enter commits typed input.
  useEffect(() => {
    const typedByHand = detectionRef.current.source === "MANUAL_TYPED";
    if (typedByHand) {
      setCountdownPercent(0);
      return;
    }
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);

    const trimmed = inputText.trim();
    if (
      !autoCommitEnabled ||
      isSpeakingReadback ||
      isProcessingCommand ||
      trimmed.length < 4
    ) {
      setCountdownPercent(0);
      return;
    }

    const startTimestamp = Date.now();
    setCountdownPercent(8);

    progressIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimestamp;
      setCountdownPercent(
        Math.min(100, Math.round((elapsed / AUTO_COMMIT_SILENCE_MS) * 100))
      );
    }, 60);

    commitTimerRef.current = setTimeout(async () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      setCountdownPercent(0);
      const commandToFire = trimmed;
      const pending = detectionRef.current;
      setInputText("");
      resetInputTracking();
      await onExecuteVoiceCommand(
        commandToFire,
        pending.source,
        pending.evidence
      );
    }, AUTO_COMMIT_SILENCE_MS);

    return () => {
      if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [
    inputText,
    autoCommitEnabled,
    isSpeakingReadback,
    isProcessingCommand,
    onExecuteVoiceCommand
  ]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    const delta = nextValue.length - previousLengthRef.current;
    previousLengthRef.current = nextValue.length;

    const wordCount = nextValue.trim()
      ? nextValue.trim().split(/\s+/).filter(Boolean).length
      : 0;
    const keystrokes = keystrokeCountRef.current;

    let source: InputSourceType = detectionRef.current.source;
    let burstCharDelta = detectionRef.current.evidence.burstCharDelta;

    if (isListeningMic) {
      source = "BROWSER_MIC";
    } else if (delta >= 8 && wordCount >= 2 && keystrokes <= 1) {
      // OS dictation tools insert a finished utterance in one burst with no
      // physical keystrokes. Clipboard or accessibility injection is allowed.
      source = "OS_DICTATION_BURST";
      burstCharDelta = delta;
    } else if (keystrokes >= 2) {
      source = "MANUAL_TYPED";
    }

    detectionRef.current = {
      source,
      evidence: { keystrokeCount: keystrokes, burstCharDelta, wordCount }
    };
    setDetectedSource(source);
    setPendingEvidence(detectionRef.current.evidence);
    setInputText(nextValue);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      keystrokeCountRef.current += 1;
    }
  };

  const handleManualFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isProcessingCommand || isSpeakingReadback) return;
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    setCountdownPercent(0);
    const pending = detectionRef.current;
    setInputText("");
    resetInputTracking();
    if (isEditingLast) {
      setIsEditingLast(false);
      setAutoCommitEnabled(true);
    }
    await onExecuteVoiceCommand(trimmed, pending.source, pending.evidence);
  };

  const handleQuickDeckTrigger = async (utterance: string) => {
    if (isProcessingCommand || isSpeakingReadback) return;
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    setCountdownPercent(0);
    setInputText("");
    resetInputTracking();
    await onExecuteVoiceCommand(utterance, "QUICK_DECK", {
      keystrokeCount: 0,
      burstCharDelta: 0,
      wordCount: 0
    });
  };

  const handleTestNoise = async () => {
    if (isProcessingCommand || isSpeakingReadback) return;
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    setCountdownPercent(0);
    setInputText("");
    resetInputTracking();
    await onExecuteVoiceCommand("krrshh zzz static noise blah blah", "QUICK_DECK", {
      keystrokeCount: 0,
      burstCharDelta: 0,
      wordCount: 0
    });
  };

  // Wispr Flow Command Mode entry point: load the last utterance, pause the
  // silence commit, and select the text so a spoken edit replaces it cleanly.
  const handleEditLast = () => {
    if (isProcessingCommand || isSpeakingReadback || !latestTelemetry) return;
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    setCountdownPercent(0);
    setAutoCommitEnabled(false);
    setIsEditingLast(true);
    setInputText(latestTelemetry.rawUtterance);
    previousLengthRef.current = latestTelemetry.rawUtterance.length;
    keystrokeCountRef.current = 0;
    detectionRef.current = {
      source: "MANUAL_TYPED",
      evidence: {
        keystrokeCount: 0,
        burstCharDelta: 0,
        wordCount: latestTelemetry.rawUtterance.trim().split(/\s+/).length
      }
    };
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  };

  const handleToggleMic = () => {
    const recognition = recognitionRef.current;
    if (!recognition || isSpeakingReadback) return;
    if (isListeningMic) {
      // An explicit stop ends the session for good; just calling stop() would
      // look like a natural pause and the restart loop would bring it back.
      micSessionRef.current = false;
      recognition.stop();
      setIsListeningMic(false);
      return;
    }
    beginMicSession();
    inputRef.current?.focus();
  };

  // Honest labels only. A label is shown when a probe proved that voice can
  // actually speak, never because an environment variable exists.
  const serverVoiceLabel =
    ttsBackend === "ELEVENLABS_CLOUD"
      ? "Cloud: ElevenLabs"
      : ttsBackend === "INDUS_LOCAL"
      ? "Neural: Piper Hindi (Local)"
      : ttsBackend === "GROQ_CLOUD"
      ? "Cloud: Groq Orpheus"
      : ttsWarming
      ? "Hindi voice warming up..."
      : null;
  const serverVoiceDisabled = ttsBackend === "BROWSER_FALLBACK";

  const circleCircumference = 87.96;
  const strokeDashoffset =
    circleCircumference - (countdownPercent / 100) * circleCircumference;

  return (
    <section
      aria-label="Hands-Free Voice Command Console"
      className="no-print bg-pit-slate/95 border border-pit-line rounded-[3px] shadow-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-pit-line">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-[2px] text-xs font-medium border ${
              isSpeakingReadback
                ? "bg-signal-amberDim text-signal-amber border-signal-amber/40"
                : isListeningMic
                ? "bg-signal-orangeDim text-signal-orange border-signal-orange/40"
                : detectedSource === "OS_DICTATION_BURST"
                ? "bg-signal-emeraldDim text-signal-emerald border-signal-emerald/40"
                : "bg-pit-black text-ticket-grey border-pit-line"
            }`}
            title="State is derived from real input evidence, never from a hardcoded label"
          >
            <NeckbandMicIcon size={14} />
            {isSpeakingReadback
              ? `Reading back: ${readbackEngine === "browser" ? "browser voice" : "Hindi voice"}`
              : isListeningMic
              ? "Browser Mic Listening (en-IN)..."
              : detectedSource === "OS_DICTATION_BURST"
              ? "OS Dictation Burst Detected (0 keystrokes)"
              : detectedSource === "MANUAL_TYPED" && inputText.length > 0
              ? "Manual Keyboard Input"
              : "Voice Bar Armed: Ready for Wispr Flow or Mic"}
          </span>

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs text-ticket-grey bg-pit-black border border-pit-line">
            Active Bay:
            <strong className="font-mono text-ticket-ivory">
              {activeVehicleRegDisplay}
            </strong>
          </span>

          {micNotice && (
            <span
              role="status"
              title={micNotice}
              className="inline-flex max-w-[420px] items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[11px] font-mono bg-signal-amberDim text-signal-amber border border-signal-amber/40"
            >
              {micNotice}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoCommitEnabled((prev) => !prev)}
            className={`px-2.5 py-1 rounded-[2px] text-xs font-mono border transition-colors ${
              autoCommitEnabled
                ? "bg-pit-elevated text-signal-emerald border-signal-emerald/35"
                : "bg-pit-black text-ticket-grey border-pit-line"
            }`}
            title="Logs your spoken sentence after 2.8 seconds of silence. Typed text waits for Enter."
          >
            Hands-Free Send: {autoCommitEnabled ? "Auto" : "Manual"}
          </button>

          <button
            type="button"
            onClick={() => setShowTools((prev) => !prev)}
            aria-expanded={showTools}
            className="px-2.5 py-1 rounded-[2px] text-xs font-mono text-ticket-grey hover:text-ticket-ivory bg-pit-black hover:bg-pit-elevated border border-pit-line transition-colors"
            title="Test noise, architecture notes"
          >
            {showTools ? "tools -" : "tools +"}
          </button>

          {showTools && (
          <button
            type="button"
            onClick={handleTestNoise}
            disabled={isProcessingCommand || isSpeakingReadback}
            className="px-2.5 py-1 rounded-[2px] text-xs font-mono text-ticket-grey hover:text-signal-amber bg-pit-black hover:bg-pit-elevated border border-pit-line disabled:opacity-40 transition-colors"
            title="Send garage static to prove the noise guard saves zero changes"
          >
            Test Noise
          </button>
          )}

          {showTools && (voiceOptions.length > 0 || serverVoiceLabel) && (
            <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[2px] text-[10px] font-mono text-ticket-grey bg-pit-black border border-pit-line">
              voice
              <select
                value={selectedVoice}
                onChange={(e) => {
                  setSelectedSpeechVoiceName(e.target.value);
                  setSelectedVoice(e.target.value);
                }}
                className="bg-pit-slate text-ticket-ivory text-[11px] font-mono border border-pit-line rounded-[2px] px-1 py-0.5 max-w-[210px]"
                title="Pick the least synthetic voice this machine has. Auto ranks natural and Indian voices first. Neural is the local Indus sidecar, Cloud is Groq Orpheus; both fall back to the browser voice."
              >
                <option value="">auto: {autoVoice}</option>
                {serverVoiceLabel && (
                  <option
                    value={CLOUD_VOICE_ID}
                    disabled={serverVoiceDisabled}
                    title={ttsVoice ?? undefined}
                  >
                    {serverVoiceLabel}
                  </option>
                )}
                {voiceOptions.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
          )}

          {showTools && (
          <button
            type="button"
            onClick={onOpenPromptInspector}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-mono text-ticket-grey hover:text-ticket-ivory bg-pit-black hover:bg-pit-elevated border border-pit-line transition-colors"
            title="Inspect technical telemetry, security controls, and Round 1 submission specs"
          >
            <SparkTerminalIcon size={13} className="text-signal-orange" />
            <span>
              Under the Hood
              {latestTelemetry ? ` (${latestTelemetry.latencyMs}ms)` : ""}
            </span>
          </button>
          )}
        </div>
      </div>

      {/* Primary Hands-Free Voice Stream Bar */}
      <form onSubmit={handleManualFormSubmit} className="relative">
        <div
          className={`flex items-center gap-3 rounded-[3px] bg-pit-black border px-3.5 py-3 transition-all duration-150 ${
            isSpeakingReadback
              ? "border-signal-amber/60 opacity-80"
              : countdownPercent > 0
              ? "border-signal-orange shadow-activeBay"
              : "border-pit-line focus-within:border-signal-orange"
          }`}
        >
          <div className="relative flex items-center justify-center w-9 h-9 shrink-0">
            <svg className="w-9 h-9 -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="#1C2027"
                strokeWidth="2.5"
              />
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke={isSpeakingReadback ? "#F59E0B" : "#FF6B00"}
                strokeWidth="2.5"
                strokeDasharray={circleCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-75"
              />
            </svg>
            <WaveformPulseIcon
              size={16}
              className={`absolute ${
                isProcessingCommand || countdownPercent > 0
                  ? "text-signal-orange animate-pulse"
                  : isSpeakingReadback
                  ? "text-signal-amber"
                  : "text-ticket-grey"
              }`}
            />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={inputText}
            disabled={isSpeakingReadback}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
            placeholder={
              isSpeakingReadback
                ? "Speaking confirmation aloud. Mic resumes right after."
                : `Speak or dictate for ${activeShortCode}`
            }
            className="w-full bg-transparent text-ticket-ivory placeholder-ticket-grey text-base font-sans focus:outline-none"
            aria-label="Hands-Free Voice Dictation Stream"
          />

          {countdownPercent > 0 && (
            <span className="shrink-0 px-2 py-0.5 rounded-[2px] text-xs font-mono tabular-nums bg-signal-orangeDim text-signal-orange border border-signal-orange/40">
              Logging...
            </span>
          )}

          <button
            type="button"
            onClick={() => setWakeEnabled((prev) => !prev)}
            disabled={!wakeSupported || isSpeakingReadback}
            aria-pressed={wakeEnabled}
            title={
              wakeSupported
                ? "Say 'hey auto' or 'autto' to start listening without touching the screen. The speech service hears the brand as auto or otto, so all three work. Arms on your first click and needs internet; the buttons work offline."
                : "Wake word needs Chrome or Edge speech recognition"
            }
            className={`shrink-0 px-2.5 py-2 rounded-[2px] text-xs font-mono border transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
              wakeEnabled
                ? "bg-signal-emeraldDim text-signal-emerald border-signal-emerald/40"
                : "bg-pit-black text-ticket-grey hover:text-ticket-ivory hover:bg-pit-elevated border-pit-line"
            }`}
          >
            {wakeEnabled ? "otto: on" : "otto: off"}
          </button>

          <button
            type="button"
            onClick={handleToggleMic}
            disabled={!micSupported || isSpeakingReadback}
            title={
              micSupported
                ? "Browser mic fallback (Chrome/Edge, en-IN). Wispr Flow stays the primary path."
                : "Use Wispr Flow or Chrome/Edge for browser mic"
            }
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] text-xs font-mono border transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
              isListeningMic
                ? "bg-signal-crimsonDim text-signal-crimson border-signal-crimson/40"
                : "bg-pit-elevated text-ticket-ivory hover:bg-pit-muted border-pit-line"
            }`}
          >
            <NeckbandMicIcon size={13} />
            <span>{isListeningMic ? "Stop" : "Mic"}</span>
          </button>

          <button
            type="submit"
            disabled={
              !inputText.trim() || isProcessingCommand || isSpeakingReadback
            }
            className="shrink-0 px-4 py-2 rounded-[2px] text-xs font-mono font-bold uppercase tracking-wider bg-signal-orange text-pit-black hover:bg-signal-orange/90 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            {isProcessingCommand ? "Saving..." : "Log"}
          </button>
        </div>
      </form>

      {latestTelemetry && (
        <button
          type="button"
          onClick={() => setShowTelemetry((prev) => !prev)}
          aria-expanded={showTelemetry}
          className="mt-2 px-1 text-[10px] font-mono text-ticket-grey hover:text-ticket-ivory underline decoration-pit-line underline-offset-2"
          title="Measured input evidence for the last command"
        >
          {showTelemetry ? "hide measurement" : "show measurement"}
        </button>
      )}

      {latestTelemetry && showTelemetry && (
        <p className="mt-1 px-1 text-[10px] font-mono text-ticket-grey tabular-nums">
          Source: {latestTelemetry.inputSource}
          {" | "}
          {(latestTelemetry.inputEvidence?.keystrokeCount ?? 0).toString()} keystrokes
          {" | "}
          {(latestTelemetry.inputEvidence?.burstCharDelta ?? 0).toString()} chars burst
          {" | "}
          {(latestTelemetry.inputEvidence?.wordCount ?? 0).toString()} words
          {" | "}
          {latestTelemetry.latencyMs}ms
        </p>
      )}

      {!latestTelemetry && pendingEvidence.wordCount > 0 && (
        <p className="mt-2 px-1 text-[10px] font-mono text-ticket-grey tabular-nums">
          Pending: {detectedSource} | {pendingEvidence.keystrokeCount} keystrokes |
          {" "}
          {pendingEvidence.burstCharDelta} chars burst
        </p>
      )}

      {/* Spoken Hindi + English Confirmation Strip */}
      <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-[2px] bg-pit-black border border-pit-line px-3.5 py-2.5">
        <div className="flex items-start gap-2.5">
          <SpeakerReadbackIcon
            size={18}
            className={`mt-0.5 shrink-0 ${
              isSpeakingReadback
                ? "text-signal-amber animate-pulse"
                : "text-signal-emerald"
            }`}
          />
          <div className="text-xs leading-relaxed">
            <p className="text-ticket-ivory font-medium">
              <span className="font-mono uppercase text-[10px] text-signal-emerald mr-2 tracking-wider">
                Spoken Reply
              </span>
              {lastHindiReadback ||
                "Bay 4821 is open. Talk through your neckband or tap a sample phrase below."}
            </p>
            {lastEnglishReadback && (
              <p className="text-ticket-grey mt-0.5 text-[11px]">
                {lastEnglishReadback}
              </p>
            )}
            {latestTelemetry?.parsedCommand.action === "UNRECOGNIZED_NOISE" && (
              <p className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[10px] font-mono uppercase tracking-wider bg-signal-amberDim text-signal-amber border border-signal-amber/40">
                Noise rejected: 0 changes made to active job card.
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0 self-end sm:self-center flex items-center gap-2">
          <button
            type="button"
            onClick={handleEditLast}
            disabled={isSpeakingReadback || !latestTelemetry}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-mono border transition-colors disabled:opacity-40 ${
              isEditingLast
                ? "bg-signal-amberDim text-signal-amber border-signal-amber/40"
                : "text-ticket-ivory bg-pit-elevated hover:bg-pit-muted border-pit-line"
            }`}
            title="Load the last utterance and select it, so Wispr Flow Command Mode can rewrite the text before it is logged"
          >
            <UndoRewindIcon size={13} className="text-signal-amber" />
            <span>{isEditingLast ? "Select + Dictate" : "Edit Last"}</span>
          </button>

          <button
            type="button"
            onClick={onReplayLastReadback}
            disabled={isSpeakingReadback}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-mono text-ticket-ivory bg-pit-elevated hover:bg-pit-muted border border-pit-line disabled:opacity-50 transition-colors"
          >
            <SpeakerReadbackIcon size={13} className="text-signal-orange" />
            <span>{isSpeakingReadback ? "Speaking..." : "Replay"}</span>
          </button>
        </div>
      </div>

      {/* Natural Shop-Floor Sample Phrases */}
      <div className="mt-3 pt-3 border-t border-pit-line">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-ticket-ivory">
              6 lines to try
            </span>
            <span className="text-[10px] font-mono text-ticket-dim">
              tap one and it runs hands-free
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowDeck((prev) => !prev)}
            aria-expanded={showDeck}
            className="text-[10px] font-mono text-ticket-dim hover:text-ticket-ivory underline decoration-pit-muted underline-offset-2 transition-colors"
          >
            {showDeck ? "hide" : "show"}
          </button>
        </div>

        {showDeck && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-[2px] border border-pit-muted bg-pit-slate/40 p-2">
          {HANDS_FREE_VOICE_DECK.map((sample) => {
            // Deck cards are actions, so they stay neutral. The Bench Rule keeps
            // signal orange for the armed bar and the active bay only.
            const badgeStyle =
              "text-ticket-grey border-pit-line bg-pit-black group-hover:text-ticket-ivory group-hover:border-ticket-dim";

            return (
              <button
                key={sample.id}
                type="button"
                disabled={isProcessingCommand || isSpeakingReadback}
                onClick={() => handleQuickDeckTrigger(sample.utterance)}
                className="group text-left p-3 rounded-[2px] bg-pit-black hover:bg-pit-elevated border border-pit-line hover:border-ticket-dim transition-all duration-150 disabled:opacity-45"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono font-semibold border ${badgeStyle}`}
                  >
                    {sample.stepTag}
                  </span>
                  {sample.tone === "crimson" ? (
                    <UndoRewindIcon
                      size={13}
                      className="text-ticket-dim group-hover:text-ticket-ivory transition-colors"
                    />
                  ) : (
                    <NeckbandMicIcon
                      size={13}
                      className="text-ticket-dim group-hover:text-ticket-ivory transition-colors"
                    />
                  )}
                </div>
                <p className="text-xs font-semibold text-ticket-ivory mb-0.5">
                  {sample.label}
                </p>
                <p className="text-[11px] font-mono text-ticket-grey leading-snug line-clamp-2">
                  &ldquo;{sample.utterance}&rdquo;
                </p>
              </button>
            );
          })}
        </div>
        )}
      </div>
    </section>
  );
}