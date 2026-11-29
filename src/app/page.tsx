"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BayStoriesRail } from "@/components/BayStoriesRail";
import { VoiceCommandConsole } from "@/components/VoiceCommandConsole";
import { VehicleBentoBoard } from "@/components/VehicleBentoBoard";
import { WhatsAppReceiptDrawer } from "@/components/WhatsAppReceiptDrawer";
import { UdhaarLedgerDrawer } from "@/components/UdhaarLedgerDrawer";
import { Round1InspectorModal } from "@/components/Round1InspectorModal";
import {
  getCachedBrowserVoices,
  setActiveTtsBackend,
  speakWorkshopConfirmation,
  subscribeEchoGuard
} from "@/lib/ttsEngine";
import {
  AuttoDatabaseSnapshot,
  InputEvidence,
  InputSourceType,
  RuntimeCapabilities,
  SendWhatsAppApiResponse,
  TtsStatusResponse,
  VehiclesApiResponse,
  VoiceCommandApiResponse,
  VoiceTelemetryEnvelope,
  WhatsAppDispatchRecord
} from "@/types/autto";

export default function AuttoWorkshopConsolePage() {
  const [dbState, setDbState] = useState<AuttoDatabaseSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessingCommand, setIsProcessingCommand] = useState(false);
  const [isSpeakingReadback, setIsSpeakingReadback] = useState(false);
  const [ttsLanguage, setTtsLanguage] = useState<"HINDI" | "ENGLISH">("HINDI");
  const [audioMuted, setAudioMuted] = useState(false);
  const [latestTelemetry, setLatestTelemetry] =
    useState<VoiceTelemetryEnvelope | null>(null);
  const [activeWhatsAppDrawer, setActiveWhatsAppDrawer] = useState(false);
  const [showRound1Modal, setShowRound1Modal] = useState(false);
  const [showKhataDrawer, setShowKhataDrawer] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [runtimeCapabilities, setRuntimeCapabilities] = useState<
    RuntimeCapabilities | undefined
  >(undefined);
  const [latestReadback, setLatestReadback] = useState<{
    hindi: string;
    english: string;
    short?: string;
  } | null>(null);
  const [ttsStatus, setTtsStatus] = useState<TtsStatusResponse | null>(null);
  // Which engine actually spoke last: piper or the browser. The menu says what
  // is available; this says what happened, and they are not the same thing.
  const [readbackEngine, setReadbackEngine] = useState<"piper" | "browser" | null>(null);

  // Subscribe to Echo-Guard state and pre-warm Chromium Indian voices (MP-03)
  useEffect(() => {
    getCachedBrowserVoices();
    const unsubscribe = subscribeEchoGuard((locked) => {
      setIsSpeakingReadback(locked);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onSource = (event: Event) => {
      const detail = (event as CustomEvent<{ engine: "piper" | "browser" }>).detail;
      setReadbackEngine(detail?.engine ?? null);
    };
    window.addEventListener("autto-readback-source", onSource);
    return () => window.removeEventListener("autto-readback-source", onSource);
  }, []);

  // Which voice can actually speak. Deliberately separate from the first state
  // load: this probe never delays the workshop floor, and it re-polls while the
  // neural sidecar is still loading weights instead of claiming it is ready.
  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;
    let polls = 0;

    const probe = async () => {
      try {
        const res = await fetch("/api/tts", { cache: "no-store" });
        if (!res.ok) return;
        const status = (await res.json()) as TtsStatusResponse;
        if (cancelled) return;
        setTtsStatus(status);
        setActiveTtsBackend(status.activeBackend);
        if (status.indusReachable && !status.indusReady && polls < 20) {
          polls += 1;
          timer = window.setTimeout(probe, 3000);
        }
      } catch {
        // No probe answer means the browser voice stays in charge.
      }
    };

    probe();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  const fetchInitialWorkshopState = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/vehicles");
      const data = (await res.json()) as VehiclesApiResponse;
      if (data.ok) {
        setDbState(data.state);
        if (data.runtimeCapabilities) {
          setRuntimeCapabilities(data.runtimeCapabilities);
        }
      } else {
        setErrorBanner(data.error);
      }
    } catch {
      setErrorBanner("Could not reach the workshop database.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialWorkshopState();
  }, [fetchInitialWorkshopState]);

  const handleExecuteVoiceCommand = useCallback(
    async (
      utterance: string,
      source: InputSourceType,
      inputEvidence?: InputEvidence
    ) => {
      if (!utterance.trim()) return;
      setIsProcessingCommand(true);
      setErrorBanner(null);

      try {
        const res = await fetch("/api/voice-command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            utterance,
            activeVehicleReg: dbState?.activeBayVehicleReg,
            source,
            inputEvidence
          })
        });

        const data = (await res.json()) as VoiceCommandApiResponse;
        if (!res.ok || !data.ok) {
          setErrorBanner(
            !data.ok ? data.error : "Voice command could not be processed."
          );
          return;
        }

        setDbState(data.state);
        setLatestTelemetry(data.telemetry);
        setLatestReadback({
          hindi: data.spokenFeedback.hindiReadback,
          english: data.spokenFeedback.englishReadback,
          short: data.spokenFeedback.shortReadback
        });

        if (
          data.telemetry.parsedCommand.action === "SEND_WHATSAPP_BILL" ||
          data.latestDispatch
        ) {
          setActiveWhatsAppDrawer(true);
        }

        speakWorkshopConfirmation({
          // The full readback, not the one-line summary: a mechanic asked for the
          // whole line, including the diagnosis and the warnings.
          hindiText: data.spokenFeedback.hindiReadback,
          // English mode gets the English sentence, not a Hinglish stub: an
          // English voice reading Hinglish is exactly the lisp people reported.
          englishText: data.spokenFeedback.englishReadback,
          actionType: data.telemetry.parsedCommand.action,
          languageMode: ttsLanguage,
          muted: audioMuted
        });
      } catch {
        setErrorBanner("Network hiccup while logging voice command.");
      } finally {
        setIsProcessingCommand(false);
      }
    },
    [dbState?.activeBayVehicleReg, ttsLanguage, audioMuted]
  );

  const handleSelectBay = useCallback(
    async (vehicleRegNormalized: string) => {
      setIsProcessingCommand(true);
      setErrorBanner(null);
      try {
        const res = await fetch("/api/vehicles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SWITCH_BAY",
            vehicleRegNormalized
          })
        });
        const data = (await res.json()) as VehiclesApiResponse;
        if (data.ok) {
          setDbState(data.state);
          if (data.spokenFeedback) {
            speakWorkshopConfirmation({
              hindiText: data.spokenFeedback.hindiReadback,
              englishText: data.spokenFeedback.englishReadback,
              actionType: "SWITCH_ACTIVE_BAY",
              languageMode: ttsLanguage,
              muted: audioMuted
            });
          }
        } else {
          setErrorBanner(data.error);
        }
      } finally {
        setIsProcessingCommand(false);
      }
    },
    [ttsLanguage, audioMuted]
  );

  const handleRegisterNewBay = useCallback(
    async (params: {
      spokenIdentifier: string;
      makeModelHint: string;
      customerPhoneSpoken: string;
      customerNameSpoken: string;
    }) => {
      setIsProcessingCommand(true);
      setErrorBanner(null);
      try {
        const res = await fetch("/api/vehicles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "UPSERT_VEHICLE",
            ...params
          })
        });
        const data = (await res.json()) as VehiclesApiResponse;
        if (data.ok) {
          setDbState(data.state);
          if (data.spokenFeedback) {
            speakWorkshopConfirmation({
              hindiText: data.spokenFeedback.hindiReadback,
              englishText: data.spokenFeedback.englishReadback,
              actionType: "REGISTER_OR_CHECK_VEHICLE",
              languageMode: ttsLanguage,
              muted: audioMuted
            });
          }
        } else {
          setErrorBanner(data.error);
        }
      } finally {
        setIsProcessingCommand(false);
      }
    },
    [ttsLanguage, audioMuted]
  );

  const handleResetDemoSeed = useCallback(async () => {
    setIsProcessingCommand(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESET_DEMO_SEED" })
      });
      const data = (await res.json()) as VehiclesApiResponse;
      if (data.ok) {
        setDbState(data.state);
        setLatestTelemetry(null);
        if (data.spokenFeedback) {
          speakWorkshopConfirmation({
            hindiText: data.spokenFeedback.hindiReadback,
            englishText: data.spokenFeedback.englishReadback,
            actionType: "REGISTER_OR_CHECK_VEHICLE",
            languageMode: ttsLanguage,
            muted: audioMuted
          });
        }
      }
    } finally {
      setIsProcessingCommand(false);
    }
  }, [ttsLanguage, audioMuted]);

  const handleDispatchLiveWhatsApp = useCallback(async () => {
    if (!dbState) return;
    setIsProcessingCommand(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/send-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleRegNormalized: dbState.activeBayVehicleReg
        })
      });
      const data = (await res.json()) as SendWhatsAppApiResponse;
      if (data.ok) {
        setDbState(data.state);
        setActiveWhatsAppDrawer(true);
        speakWorkshopConfirmation({
          hindiText: data.spokenFeedback.hindiReadback,
          englishText: data.spokenFeedback.englishReadback,
          actionType: "SEND_WHATSAPP_BILL",
          languageMode: ttsLanguage,
          muted: audioMuted
        });
      } else {
        setErrorBanner(data.error);
      }
    } finally {
      setIsProcessingCommand(false);
    }
  }, [dbState, ttsLanguage, audioMuted]);

  if (isLoading || !dbState) {
    return (
      <main className="min-h-screen bg-pit-black flex items-center justify-center p-6">
        <div className="bg-pit-slate border border-pit-line rounded-[3px] p-6 max-w-sm w-full text-center font-mono">
          <div className="inline-block w-2.5 h-2.5 rounded-full bg-signal-orange animate-ping mb-3" />
          <p className="text-xs tracking-wider text-ticket-ivory">
            Opening Workshop Floor...
          </p>
        </div>
      </main>
    );
  }

  const vehiclesList = Object.values(dbState.vehicles);
  const activeVehicle =
    dbState.vehicles[dbState.activeBayVehicleReg] || vehiclesList[0];
  const activeJobCard =
    (activeVehicle?.activeJobCardId
      ? dbState.jobCards[activeVehicle.activeJobCardId]
      : undefined) || Object.values(dbState.jobCards)[0];

  if (!activeVehicle || !activeJobCard) {
    return (
      <main className="min-h-screen bg-pit-black flex items-center justify-center p-6">
        <div className="bg-pit-slate border border-pit-line rounded-[3px] p-6 max-w-sm w-full text-center font-mono space-y-3">
          <p className="text-xs text-ticket-ivory">
            No active vehicles found on the workshop floor.
          </p>
          <button
            type="button"
            onClick={handleResetDemoSeed}
            className="px-4 py-2 rounded-[2px] text-xs font-bold uppercase bg-signal-orange text-pit-black"
          >
            Load Starter Floor
          </button>
        </div>
      </main>
    );
  }

  const latestDispatchForVehicle: WhatsAppDispatchRecord | null =
    dbState.dispatches.find(
      (d) => d.vehicleRegDisplay === activeVehicle.vehicleRegDisplay
    ) || null;

  const merchantVpa = runtimeCapabilities?.merchantVpa || "autocraftgarage@okaxis";
  const merchantName =
    runtimeCapabilities?.merchantName || "AutoCraft Garage & Service";
  const totalPendingUdhaarInr = vehiclesList.reduce(
    (sum, vehicle) => sum + vehicle.totalCumulativeUdhaarInr,
    0
  );

  return (
    <div className="min-h-screen flex flex-col">
      <BayStoriesRail
        workshopName={dbState.workshopName}
        vehicles={vehiclesList}
        jobCards={dbState.jobCards}
        activeVehicleReg={activeVehicle.vehicleRegNormalized}
        ttsLanguage={ttsLanguage}
        audioMuted={audioMuted}
        isBusy={isProcessingCommand}
        runtimeCapabilities={runtimeCapabilities}
        totalPendingUdhaarInr={totalPendingUdhaarInr}
        onOpenKhata={() => setShowKhataDrawer(true)}
        onSelectBay={handleSelectBay}
        onRegisterNewBay={handleRegisterNewBay}
        onToggleLanguage={() =>
          setTtsLanguage((prev) => (prev === "HINDI" ? "ENGLISH" : "HINDI"))
        }
        onToggleMute={() => setAudioMuted((prev) => !prev)}
        onResetDemoSeed={handleResetDemoSeed}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-4 space-y-4">
        {errorBanner && (
          <div className="no-print p-3 rounded-[2px] bg-signal-crimsonDim border border-signal-crimson text-xs font-mono text-signal-crimson flex items-center justify-between">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <VoiceCommandConsole
          activeVehicleRegDisplay={activeVehicle.vehicleRegDisplay}
          activeShortCode={activeVehicle.shortCode}
          isProcessingCommand={isProcessingCommand}
          isSpeakingReadback={isSpeakingReadback}
          isModalOpen={activeWhatsAppDrawer || showRound1Modal || showKhataDrawer}
          lastHindiReadback={
            latestReadback?.hindi ?? activeJobCard.lastSpokenReadbackHindi
          }
          lastEnglishReadback={
            latestReadback?.english ?? activeJobCard.lastSpokenReadbackEnglish
          }
          latestTelemetry={latestTelemetry}
          ttsBackend={ttsStatus?.activeBackend ?? "BROWSER_FALLBACK"}
          ttsVoice={ttsStatus?.localVoice ?? null}
          readbackEngine={readbackEngine}
          ttsWarming={Boolean(ttsStatus?.indusReachable && !ttsStatus?.indusReady)}
          onExecuteVoiceCommand={handleExecuteVoiceCommand}
          onReplayLastReadback={() =>
            speakWorkshopConfirmation({
              hindiText: activeJobCard.lastSpokenReadbackHindi,
              englishText: activeJobCard.lastSpokenReadbackEnglish,
              languageMode: ttsLanguage,
              muted: false
            })
          }
          onOpenPromptInspector={() => setShowRound1Modal(true)}
        />

        <VehicleBentoBoard
          vehicle={activeVehicle}
          jobCard={activeJobCard}
          latestDispatch={latestDispatchForVehicle}
          isBusy={isProcessingCommand}
          onTriggerVoicePhrase={(phrase) =>
            handleExecuteVoiceCommand(phrase, "QUICK_DECK")
          }
          onOpenWhatsAppDrawer={() => setActiveWhatsAppDrawer(true)}
          onDispatchLiveWhatsApp={handleDispatchLiveWhatsApp}
        />
      </main>

      <WhatsAppReceiptDrawer
        isOpen={activeWhatsAppDrawer}
        workshopName={dbState.workshopName}
        vehicle={activeVehicle}
        jobCard={activeJobCard}
        latestDispatch={latestDispatchForVehicle}
        merchantVpa={merchantVpa}
        merchantName={merchantName}
        onClose={() => setActiveWhatsAppDrawer(false)}
        onTriggerLiveDispatch={handleDispatchLiveWhatsApp}
      />

      <UdhaarLedgerDrawer
        isOpen={showKhataDrawer}
        vehicles={vehiclesList}
        jobCards={dbState.jobCards}
        merchantVpa={merchantVpa}
        merchantName={merchantName}
        onSelectBay={handleSelectBay}
        onClose={() => setShowKhataDrawer(false)}
      />

      <Round1InspectorModal
        isOpen={showRound1Modal}
        onClose={() => setShowRound1Modal(false)}
      />
    </div>
  );
}