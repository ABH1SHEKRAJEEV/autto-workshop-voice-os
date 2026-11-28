import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseWorkshopVoiceCommand } from "@/lib/intentParser";
import {
  AuttoDatabaseState,
  buildSpokenHistoryRecallBriefing,
  findVehicleBySpokenIdentifier,
  loadDatabaseState,
  saveDatabaseState,
  upsertVehicleAndOpenBay
} from "@/lib/db";
import {
  applySpokenDiagnosisAndParts,
  applyVoiceCorrectionOrUndo,
  settleJobCardAndArchiveHistory
} from "@/lib/billingEngine";
import { buildLockedUpiPaymentPayload } from "@/lib/upiGenerator";
import {
  CROSS_SITE_REJECTION,
  isTrustedBrowserRequest
} from "@/lib/requestGuard";
import {
  assertNever,
  InputEvidence,
  InputSourceType,
  JobCard,
  NluEngine,
  ParsedVoiceCommand,
  SpokenFeedbackEnvelope,
  VehicleRecord,
  VoiceCommandApiResponse,
  WhatsAppDispatchRecord
} from "@/types/autto";

const rateLimitBuckets = new Map<string, number[]>();
const MAX_REQ_PER_MINUTE = Number(process.env.RATE_LIMIT_MAX_REQ_PER_MIN || 30);

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (rateLimitBuckets.get(clientKey) || []).filter(
    (t) => t > windowStart
  );
  if (timestamps.length >= MAX_REQ_PER_MINUTE) {
    return false;
  }
  timestamps.push(now);
  rateLimitBuckets.set(clientKey, timestamps);
  return true;
}

const IncomingVoiceRequestSchema = z.object({
  utterance: z.string().min(2).max(600),
  activeVehicleReg: z.string().max(32).optional(),
  source: z
    .enum(["OS_DICTATION_BURST", "BROWSER_MIC", "MANUAL_TYPED", "QUICK_DECK"])
    .default("MANUAL_TYPED"),
  inputEvidence: z
    .object({
      keystrokeCount: z.number().int().min(0),
      burstCharDelta: z.number().int().min(0),
      wordCount: z.number().int().min(0)
    })
    .optional()
});

/**
 * Single response builder for every voice action, including the recovery paths
 * that must return without writing to the database.
 */
function buildVoiceCommandResponse(params: {
  state: AuttoDatabaseState;
  source: InputSourceType;
  utterance: string;
  parsed: ParsedVoiceCommand;
  engineUsed: NluEngine;
  latencyMs: number;
  spokenFeedback: SpokenFeedbackEnvelope;
  latestDispatch: WhatsAppDispatchRecord | null;
  inputEvidence?: InputEvidence;
}): NextResponse<VoiceCommandApiResponse> {
  const activeJob = Object.values(params.state.jobCards).find(
    (job) => job.vehicleRegNormalized === params.state.activeBayVehicleReg
  );
  const shortCode = params.state.activeBayVehicleReg.slice(-4);
  const rupees = (value: number) => Math.round(value).toLocaleString("en-IN");
  const action = params.parsed.action;
  const shortReadback =
    action === "UNRECOGNIZED_NOISE"
      ? "Samajh nahi aaya. Gaadi number aur kaam dobara bolein."
      : action === "SEND_WHATSAPP_BILL" && activeJob
      ? `Bill bhej diya. ${rupees(activeJob.amountPaidInr)} mila, ${rupees(
          activeJob.udhaarLoggedThisJobInr
        )} udhaar.`
      : action === "CORRECTION_UNDO" && activeJob
      ? `Theek kar diya. Total ${rupees(activeJob.grandTotalInr)} rupaye.`
      : action === "LOG_DIAGNOSIS_AND_PARTS" && activeJob
      ? `Bay ${shortCode}. Total ${rupees(activeJob.grandTotalInr)} rupaye.`
      : `Bay ${shortCode} khul gaya.`;

  return NextResponse.json({
    ok: true,
    source: params.source,
    telemetry: {
      rawUtterance: params.utterance,
      parsedCommand: params.parsed,
      engineUsed: params.engineUsed,
      latencyMs: params.latencyMs,
      inputSource: params.source,
      inputEvidence: params.inputEvidence
    },
    spokenFeedback: { ...params.spokenFeedback, shortReadback },
    latestDispatch: params.latestDispatch,
    state: params.state
  });
}

/**
 * Guarantees a non-null VehicleRecord and JobCard without unsafe '!' assertions (MP-01).
 */
function resolveVehicleAndJobCard(
  state: AuttoDatabaseState,
  spokenVehicleIdentifier: string | null | undefined,
  vehicleModelHint: string | null | undefined,
  customerPhoneSpoken: string | null | undefined,
  reopenIfSettled: boolean
): { vehicle: VehicleRecord; jobCard: JobCard } {
  let vehicle = findVehicleBySpokenIdentifier(
    state,
    spokenVehicleIdentifier,
    vehicleModelHint
  );

  if (!vehicle && spokenVehicleIdentifier) {
    const created = upsertVehicleAndOpenBay(state, {
      spokenIdentifier: spokenVehicleIdentifier,
      makeModelHint: vehicleModelHint,
      customerPhoneSpoken
    });
    return { vehicle: created.vehicle, jobCard: created.jobCard };
  }

  if (!vehicle) {
    vehicle =
      state.vehicles[state.activeBayVehicleReg] ||
      Object.values(state.vehicles)[0];
  }

  state.activeBayVehicleReg = vehicle.vehicleRegNormalized;

  const existingJob = vehicle.activeJobCardId
    ? state.jobCards[vehicle.activeJobCardId]
    : undefined;

  if (
    !existingJob ||
    (reopenIfSettled && existingJob.status === "COMPLETED_SENT")
  ) {
    const reopened = upsertVehicleAndOpenBay(state, {
      spokenIdentifier: vehicle.vehicleRegNormalized
    });
    return { vehicle: reopened.vehicle, jobCard: reopened.jobCard };
  }

  return { vehicle, jobCard: existingJob };
}

export async function POST(
  req: NextRequest
): Promise<NextResponse<VoiceCommandApiResponse>> {
  if (!isTrustedBrowserRequest(req)) {
    return NextResponse.json(CROSS_SITE_REJECTION, { status: 403 });
  }

  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local-shop-bay";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many rapid voice commands. Please pause for a few seconds."
      },
      { status: 429 }
    );
  }

  try {
    const rawBody = await req.json();
    const { utterance, activeVehicleReg, source, inputEvidence } =
      IncomingVoiceRequestSchema.parse(rawBody);

    const state = loadDatabaseState();
    if (activeVehicleReg && state.vehicles[activeVehicleReg]) {
      state.activeBayVehicleReg = activeVehicleReg;
    }

    const { parsed, engineUsed, latencyMs } =
      await parseWorkshopVoiceCommand(utterance);

    let hindiReadback = "";
    let englishReadback = "";
    let latestDispatch: WhatsAppDispatchRecord | null = null;

    switch (parsed.action) {
      case "REGISTER_OR_CHECK_VEHICLE":
      case "SWITCH_ACTIVE_BAY": {
        if (parsed.invalidPhoneDetected) {
          // Recovery path: never create a ghost bay and never overwrite a
          // previously valid phone with a malformed number. Zero DB writes.
          return buildVoiceCommandResponse({
            state,
            source,
            utterance,
            parsed,
            engineUsed,
            latencyMs,
            spokenFeedback: {
              hindiReadback:
                "Yeh sahi 10-digit Indian mobile number nahi hai. 6 se 9 se shuru hone wala 10-digit number dobara bolen.",
              englishReadback:
                "Invalid Indian mobile number ignored. Please repeat a valid 10-digit number starting with 6 to 9."
            },
            latestDispatch: null,
            inputEvidence
          });
        }

        const targetId =
          parsed.spokenVehicleIdentifier || state.activeBayVehicleReg;

        const { vehicle, jobCard, isReturningVehicle } =
          upsertVehicleAndOpenBay(state, {
            spokenIdentifier: targetId,
            makeModelHint: parsed.vehicleModelHint,
            customerPhoneSpoken: parsed.customerPhoneSpoken,
            customerNameSpoken: parsed.customerNameSpoken
          });

        if (isReturningVehicle) {
          const recall = buildSpokenHistoryRecallBriefing(vehicle);
          hindiReadback = recall.hindiReadback;
          englishReadback = recall.englishReadback;
        } else {
          hindiReadback = `Nayi gaadi ${vehicle.vehicleRegDisplay} bay mein register ho gayi. Customer WhatsApp ${vehicle.customerPhoneDisplay} jud gaya.`;
          englishReadback = `Registered ${vehicle.vehicleRegDisplay} (${vehicle.makeModel}) with WhatsApp ${vehicle.customerPhoneDisplay}.`;
        }

        jobCard.lastVoiceUtterance = utterance;
        jobCard.lastSpokenReadbackHindi = hindiReadback;
        jobCard.lastSpokenReadbackEnglish = englishReadback;
        break;
      }

      case "LOG_DIAGNOSIS_AND_PARTS": {
        if (parsed.unpricedCustomTerm && parsed.itemsToAdd.length === 0) {
          // Recovery path: ask for the rupee amount instead of logging Rs 0.
          return buildVoiceCommandResponse({
            state,
            source,
            utterance,
            parsed,
            engineUsed,
            latencyMs,
            spokenFeedback: {
              hindiReadback: `${parsed.unpricedCustomTerm} ka kitna rupaya lagana hai? Daam ke saath dobara bolen.`,
              englishReadback: `No price heard for '${parsed.unpricedCustomTerm}'. Please repeat with the rupee amount.`
            },
            latestDispatch: null,
            inputEvidence
          });
        }

        const { jobCard } = resolveVehicleAndJobCard(
          state,
          parsed.spokenVehicleIdentifier,
          parsed.vehicleModelHint,
          parsed.customerPhoneSpoken,
          true
        );

        const logResult = applySpokenDiagnosisAndParts(jobCard, {
          rawUtterance: utterance,
          reportedSymptoms: parsed.reportedSymptoms,
          diagnosticFindings: parsed.diagnosticFindings,
          advisoriesForNextVisit: parsed.advisoriesForNextVisit,
          itemsToAdd: parsed.itemsToAdd
        });

        hindiReadback = logResult.hindiReadback;
        englishReadback = logResult.englishReadback;
        break;
      }

      case "CORRECTION_UNDO": {
        const { jobCard } = resolveVehicleAndJobCard(
          state,
          parsed.spokenVehicleIdentifier,
          parsed.vehicleModelHint,
          parsed.customerPhoneSpoken,
          false
        );

        const undoResult = applyVoiceCorrectionOrUndo(jobCard, {
          rawUtterance: utterance,
          targetTerm: parsed.correctionTargetTerm,
          correctedUnitPriceInr: parsed.correctedUnitPriceInr,
          removeLastItem: parsed.removeLastItem
        });

        hindiReadback = undoResult.hindiReadback;
        englishReadback = undoResult.englishReadback;
        break;
      }

      case "SEND_WHATSAPP_BILL": {
        const { vehicle, jobCard } = resolveVehicleAndJobCard(
          state,
          parsed.spokenVehicleIdentifier,
          parsed.vehicleModelHint,
          parsed.customerPhoneSpoken,
          false
        );

        const settlement = settleJobCardAndArchiveHistory(vehicle, jobCard, {
          rawUtterance: utterance,
          paymentCollectedInr: parsed.paymentCollectedInr,
          paymentMode: parsed.paymentMode
        });

        hindiReadback = settlement.hindiReadback;
        englishReadback = settlement.englishReadback;

        const amountDueForUpi =
          jobCard.udhaarLoggedThisJobInr > 0
            ? jobCard.udhaarLoggedThisJobInr
            : jobCard.grandTotalInr;

        // Unified server-locked UPI builder (LOX-03, KAR-05)
        const upiPayload = buildLockedUpiPaymentPayload({
          amountInr: amountDueForUpi,
          vehicleRegDisplay: vehicle.vehicleRegDisplay,
          jobId: jobCard.jobId,
          serverMerchantVpa: process.env.MERCHANT_UPI_VPA,
          serverMerchantName: process.env.MERCHANT_DISPLAY_NAME
        });

        const replacedPartsLines = jobCard.lineItems.map(
          (item) =>
            `- ${item.canonicalName} (x${item.quantity}): Rs ${item.lineTotalInr}`
        );

        const formattedWhatsAppMessage = [
          `*${state.workshopName} - Digital Job Card & Diagnostic Report*`,
          `Vehicle: *${vehicle.vehicleRegDisplay}* (${vehicle.makeModel})`,
          `Customer: ${vehicle.customerName}`,
          ``,
          `*1. Diagnostic Findings:*`,
          ...(jobCard.reportedSymptoms.length > 0
            ? jobCard.reportedSymptoms.map((s) => `- Issue: ${s}`)
            : []),
          ...(jobCard.diagnosticFindings.length > 0
            ? jobCard.diagnosticFindings.map((d) => `- Work Done: ${d}`)
            : ["- Standard workshop inspection completed"]),
          ``,
          `*2. Parts & Labour Billed:*`,
          ...(replacedPartsLines.length > 0
            ? replacedPartsLines
            : ["- Workshop inspection"]),
          ``,
          `*3. Advisory for Next Service:*`,
          ...(jobCard.advisoriesForNextVisit.length > 0
            ? jobCard.advisoriesForNextVisit.map((a) => `- Alert: ${a}`)
            : ["- No pending warnings"]),
          ``,
          `*Total Bill:* Rs ${jobCard.grandTotalInr} (incl. GST Rs ${jobCard.totalGstInr})`,
          `*Paid Now:* Rs ${jobCard.amountPaidInr} (${jobCard.paymentMode})`,
          `*Balance Udhaar:* Rs ${jobCard.udhaarLoggedThisJobInr}`,
          `*Pay via UPI:* ${upiPayload.upiUri}`
        ].join("\n");

        latestDispatch = {
          dispatchId: `WA-${vehicle.shortCode}-${Date.now().toString().slice(-4)}`,
          jobId: jobCard.jobId,
          vehicleRegDisplay: vehicle.vehicleRegDisplay,
          makeModel: vehicle.makeModel,
          customerName: vehicle.customerName,
          customerWhatsappE164: vehicle.customerWhatsappE164,
          diagnosticSummaryLines: [
            ...jobCard.reportedSymptoms,
            ...jobCard.diagnosticFindings
          ],
          replacedPartsLines,
          nextVisitAdvisories: jobCard.advisoriesForNextVisit,
          grandTotalInr: jobCard.grandTotalInr,
          amountPaidInr: jobCard.amountPaidInr,
          balanceUdhaarInr: jobCard.udhaarLoggedThisJobInr,
          upiIntentUri: upiPayload.upiUri,
          merchantVpaLocked: upiPayload.merchantVpa,
          formattedWhatsAppMessage,
          deliveryMode: "SANDBOX_PREVIEW_READY",
          dispatchedAtIso: new Date().toISOString()
        };

        state.dispatches.unshift(latestDispatch);
        break;
      }

      case "UNRECOGNIZED_NOISE": {
        // Recovery path: garage static must never mutate the job card.
        return buildVoiceCommandResponse({
          state,
          source,
          utterance,
          parsed,
          engineUsed,
          latencyMs,
          spokenFeedback: {
            hindiReadback:
              "Samajh nahi aaya, gaadi number aur kaam dobara bolen.",
            englishReadback:
              "Could not catch that over garage noise. Zero changes saved. Please repeat vehicle number and work."
          },
          latestDispatch: null,
          inputEvidence
        });
      }

      default:
        return assertNever(parsed.action);
    }

    const savedState = saveDatabaseState(state);

    return buildVoiceCommandResponse({
      state: savedState,
      source,
      utterance,
      parsed,
      engineUsed,
      latencyMs,
      spokenFeedback: { hindiReadback, englishReadback },
      latestDispatch,
      inputEvidence
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Invalid voice command request";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}