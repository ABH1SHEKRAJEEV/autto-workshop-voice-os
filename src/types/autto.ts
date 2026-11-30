import { z } from "zod";

export const VoiceActionEnum = z.enum([
  "REGISTER_OR_CHECK_VEHICLE",
  "LOG_DIAGNOSIS_AND_PARTS",
  "CORRECTION_UNDO",
  "SEND_WHATSAPP_BILL",
  "SWITCH_ACTIVE_BAY",
  "UNRECOGNIZED_NOISE"
]);

export type VoiceActionType = z.infer<typeof VoiceActionEnum>;

/**
 * Honest input provenance. The server only ever receives what the client
 * physically observed: keystroke counts and insertion deltas. No badge claims
 * a dictation tool that did not produce a burst.
 */
export const InputSourceEnum = z.enum([
  "OS_DICTATION_BURST",
  "BROWSER_MIC",
  "MANUAL_TYPED",
  "QUICK_DECK"
]);
export type InputSourceType = z.infer<typeof InputSourceEnum>;

export const InputEvidenceSchema = z.object({
  keystrokeCount: z.number().int().min(0),
  burstCharDelta: z.number().int().min(0),
  wordCount: z.number().int().min(0)
});
export type InputEvidence = z.infer<typeof InputEvidenceSchema>;

export const ItemCategoryEnum = z.enum(["PART", "CONSUMABLE", "LABOUR"]);
export type ItemCategory = z.infer<typeof ItemCategoryEnum>;

export const PaymentModeEnum = z.enum([
  "UPI",
  "CASH",
  "MIXED",
  "UDHAAR_ONLY"
]);
export type SettlementPaymentMode = z.infer<typeof PaymentModeEnum>;
export type JobPaymentMode = SettlementPaymentMode | "UNPAID";

export const VehicleCategoryEnum = z.enum([
  "TWO_WHEELER",
  "AUTO_RICKSHAW",
  "FOUR_WHEELER"
]);
export type VehicleCategory = z.infer<typeof VehicleCategoryEnum>;

/**
 * Strict schema for a single spoken spare part, consumable, or labour entry (LOX-02).
 * Never accepts pre-computed subtotals or tax values from the LLM.
 */
export const SpokenPartOrLaborInputSchema = z.object({
  rawSpokenTerm: z.string().min(1).max(120),
  quantity: z.number().int().min(1).max(99).default(1),
  spokenUnitPriceInr: z.number().min(0).max(500000).nullable().default(null),
  categoryHint: ItemCategoryEnum.nullable().default(null)
});

export type SpokenPartOrLaborInput = z.infer<
  typeof SpokenPartOrLaborInputSchema
>;

/**
 * Strict structured output schema for the Hinglish Workshop NLU Parser (LOX-02).
 * Enforces Zero-LLM-Math: no total, GST, or udhaar balance fields exist on this schema.
 */
export const ParsedVoiceCommandSchema = z.object({
  action: VoiceActionEnum,
  spokenVehicleIdentifier: z.string().max(32).nullable().default(null),
  vehicleModelHint: z.string().max(64).nullable().default(null),
  customerPhoneSpoken: z.string().max(24).nullable().default(null),
  customerNameSpoken: z.string().max(64).nullable().default(null),
  reportedSymptoms: z.array(z.string().max(200)).default([]),
  diagnosticFindings: z.array(z.string().max(200)).default([]),
  advisoriesForNextVisit: z.array(z.string().max(200)).default([]),
  itemsToAdd: z.array(SpokenPartOrLaborInputSchema).default([]),
  correctionTargetTerm: z.string().max(100).nullable().default(null),
  correctedUnitPriceInr: z.number().min(0).max(500000).nullable().default(null),
  removeLastItem: z.boolean().default(false),
  paymentCollectedInr: z.number().min(0).max(500000).nullable().default(null),
  paymentMode: PaymentModeEnum.nullable().default(null),
  invalidPhoneDetected: z.boolean().default(false),
  unpricedCustomTerm: z.string().max(120).nullable().default(null)
});

export type ParsedVoiceCommand = z.infer<typeof ParsedVoiceCommandSchema>;

export interface WorkshopCatalogSku {
  skuId: string;
  canonicalName: string;
  category: ItemCategory;
  slangAliases: string[];
  hsnSacCode: string;
  gstRatePercent: 0 | 5 | 12 | 18 | 28;
  defaultUnitPriceInr: number;
  applicableVehicles: VehicleCategory[];
}

export interface LineItem {
  itemId: string;
  matchedSkuId: string | null;
  canonicalName: string;
  spokenTerm: string;
  category: ItemCategory;
  quantity: number;
  unitPriceInr: number;
  hsnSacCode: string;
  gstRatePercent: number;
  taxableAmountInr: number;
  gstAmountInr: number;
  lineTotalInr: number;
  isAdHocFallback: boolean;
  addedAtIso: string;
}

export interface HistoricalServiceRecord {
  visitId: string;
  visitDateIso: string;
  odometerKm: number | null;
  whatWentWrong: string[];
  whatWasFixedAndPartsReplaced: string[];
  advisoriesLoggedForNextVisit: string[];
  totalBillInr: number;
  paidInr: number;
  udhaarBalanceInr: number;
}

export interface VehicleRecord {
  workshopId: string;
  vehicleRegNormalized: string;
  vehicleRegDisplay: string;
  shortCode: string;
  makeModel: string;
  vehicleCategory: VehicleCategory;
  customerName: string;
  customerWhatsappE164: string;
  customerPhoneDisplay: string;
  activeJobCardId: string | null;
  totalCumulativeUdhaarInr: number;
  pastServiceHistory: HistoricalServiceRecord[];
  createdAtIso: string;
  lastVisitedIso: string;
}

export interface JobCard {
  jobId: string;
  workshopId: string;
  vehicleRegNormalized: string;
  status: "OPEN_IN_BAY" | "COMPLETED_SENT";
  completionPercent: number;
  reportedSymptoms: string[];
  diagnosticFindings: string[];
  advisoriesForNextVisit: string[];
  lineItems: LineItem[];
  subtotalTaxableInr: number;
  totalGstInr: number;
  grandTotalInr: number;
  amountPaidInr: number;
  udhaarLoggedThisJobInr: number;
  paymentMode: JobPaymentMode;
  lastVoiceUtterance: string;
  lastSpokenReadbackHindi: string;
  lastSpokenReadbackEnglish: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface WhatsAppDispatchRecord {
  dispatchId: string;
  jobId: string;
  vehicleRegDisplay: string;
  makeModel: string;
  customerName: string;
  customerWhatsappE164: string;
  diagnosticSummaryLines: string[];
  replacedPartsLines: string[];
  nextVisitAdvisories: string[];
  grandTotalInr: number;
  amountPaidInr: number;
  balanceUdhaarInr: number;
  upiIntentUri: string;
  merchantVpaLocked: string;
  formattedWhatsAppMessage: string;
  deliveryMode: "LIVE_API_SENT" | "SANDBOX_PREVIEW_READY";
  dispatchedAtIso: string;
}

/**
 * Compile-time exhaustiveness guard (MP-01).
 */
export function assertNever(value: never): never {
  throw new Error(
    `Unhandled discriminated union member: ${JSON.stringify(value)}`
  );
}

export interface SpokenFeedbackEnvelope {
  hindiReadback: string;
  englishReadback: string;
  /** One short line for text-to-speech. Part codes and enumerations stay on screen. */
  shortReadback?: string;
}

export interface VoiceTelemetryEnvelope {
  rawUtterance: string;
  parsedCommand: ParsedVoiceCommand;
  engineUsed: NluEngine;
  latencyMs: number;
  inputSource: InputSourceType;
  inputEvidence?: InputEvidence;
}

export interface AuttoDatabaseSnapshot {
  workshopId: string;
  workshopName: string;
  activeBayVehicleReg: string;
  vehicles: Record<string, VehicleRecord>;
  jobCards: Record<string, JobCard>;
  dispatches: WhatsAppDispatchRecord[];
  lastUpdatedIso: string;
}

export type VoiceCommandApiResponse =
  | {
      ok: true;
      source: InputSourceType;
      telemetry: VoiceTelemetryEnvelope;
      spokenFeedback: SpokenFeedbackEnvelope;
      latestDispatch: WhatsAppDispatchRecord | null;
      state: AuttoDatabaseSnapshot;
    }
  | { ok: false; error: string };

export type NluEngine =
  | "GEMINI_STRUCTURED_NLU"
  | "GROQ_STRUCTURED_NLU"
  | "DETERMINISTIC_HINGLISH_ENGINE";

export interface RuntimeCapabilities {
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  /** The same Groq key can speak the readback through Orpheus. */
  hasCloudVoice: boolean;
  hasTwilioConfig: boolean;
  modeLabel: string;
  merchantVpa: string;
  merchantName: string;
}

/**
 * Which voice can actually speak right now. `TTS_SERVICE_URL` being present
 * proves nothing, because compose sets it even when the neural profile is off.
 * Only a successful /health probe with ready true counts as a local voice.
 */
export type TtsActiveBackend =
  | "ELEVENLABS_CLOUD"
  | "INDUS_LOCAL"
  | "GROQ_CLOUD"
  | "BROWSER_FALLBACK";

export interface TtsStatusResponse {
  ok: true;
  indusReachable: boolean;
  indusReady: boolean;
  hasCloudVoice: boolean;
  hasElevenLabs: boolean;
  activeBackend: TtsActiveBackend;
  /** Which voice the sidecar reports, e.g. "piper hi_IN (pratham)". */
  localVoice: string | null;
  /** Why the sidecar could not load its voice, when it could not. */
  localVoiceError: string | null;
}

export type VehiclesApiResponse =
  | {
      ok: true;
      state: AuttoDatabaseSnapshot;
      isReturningVehicle?: boolean;
      spokenFeedback?: SpokenFeedbackEnvelope;
      catalogCount?: number;
      catalog?: WorkshopCatalogSku[];
      runtimeCapabilities?: RuntimeCapabilities;
    }
  | { ok: false; error: string };

export type SendWhatsAppApiResponse =
  | {
      ok: true;
      dispatch: WhatsAppDispatchRecord;
      spokenFeedback: SpokenFeedbackEnvelope;
      state: AuttoDatabaseSnapshot;
    }
  | { ok: false; error: string };