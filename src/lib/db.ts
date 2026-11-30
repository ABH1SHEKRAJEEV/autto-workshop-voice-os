import fs from "fs";
import path from "path";
import {
  AuttoDatabaseSnapshot,
  JobCard,
  VehicleCategory,
  VehicleRecord
} from "@/types/autto";
import {
  normalizeIndianPhoneE164,
  normalizeVehiclePlate
} from "@/lib/plateNormalizer";

export type AuttoDatabaseState = AuttoDatabaseSnapshot;

const DEFAULT_WORKSHOP_ID = "WS-AUTOCRAFT-01";
const DEFAULT_WORKSHOP_NAME = "AutoCraft Garage & Service";
const DB_DIR = process.env.AUTTO_DATA_DIR || path.join(process.cwd(), ".autto-data");
const DB_FILE = path.join(DB_DIR, "workshop-db.json");

let inMemoryFallbackState: AuttoDatabaseState | null = null;

function inferVehicleCategory(makeModel: string): VehicleCategory {
  const lower = makeModel.toLowerCase();
  if (
    lower.includes("auto") ||
    lower.includes("rickshaw") ||
    lower.includes("ape") ||
    lower.includes("tvs king") ||
    lower.includes("maxima")
  ) {
    return "AUTO_RICKSHAW";
  }
  if (
    lower.includes("swift") ||
    lower.includes("wagonr") ||
    lower.includes("alto") ||
    lower.includes("i20") ||
    lower.includes("innova") ||
    lower.includes("car")
  ) {
    return "FOUR_WHEELER";
  }
  return "TWO_WHEELER";
}

/**
 * Creates a clean 3-vehicle seeded workshop database with realistic longitudinal service history.
 */
export function createSeedDatabaseState(): AuttoDatabaseState {
  const nowIso = new Date().toISOString();

  const job4821: JobCard = {
    jobId: "JC-4821-101",
    workshopId: DEFAULT_WORKSHOP_ID,
    vehicleRegNormalized: "KL07CD4821",
    status: "OPEN_IN_BAY",
    completionPercent: 45,
    reportedSymptoms: ["Carburettor idling rough on cold start"],
    diagnosticFindings: ["Completed: Carburettor Ultrasonic Clean & Tune"],
    advisoriesForNextVisit: [],
    lineItems: [
      {
        itemId: "LI-SEED-4821-1",
        matchedSkuId: "SKU-LAB-001",
        canonicalName: "Carburettor Ultrasonic Clean & Tune",
        spokenTerm: "carburettor clean",
        category: "LABOUR",
        quantity: 1,
        unitPriceInr: 180,
        hsnSacCode: "9987",
        gstRatePercent: 18,
        taxableAmountInr: 152.54,
        gstAmountInr: 27.46,
        lineTotalInr: 180,
        isAdHocFallback: false,
        addedAtIso: nowIso
      }
    ],
    subtotalTaxableInr: 152.54,
    totalGstInr: 27.46,
    grandTotalInr: 180,
    amountPaidInr: 0,
    udhaarLoggedThisJobInr: 0,
    paymentMode: "UNPAID",
    lastVoiceUtterance: "Gaadi KL-07-CD-4821 check karo",
    lastSpokenReadbackHindi:
      "Gaadi 4821 Bajaj Pulsar 150 khul gayi. Pichli baar clutch plate badla tha aur chain sprocket ka warning likha hai. Purana udhaar 200 rupaye baaki hai.",
    lastSpokenReadbackEnglish:
      "Opened Bay 4821 (Bajaj Pulsar 150). Last visit: Clutch plate replaced; pending warning: Chain sprocket kit wear. Prior udhaar: Rs 200.",
    createdAtIso: nowIso,
    updatedAtIso: nowIso
  };

  const job1904: JobCard = {
    jobId: "JC-1904-102",
    workshopId: DEFAULT_WORKSHOP_ID,
    vehicleRegNormalized: "KL07BH1904",
    status: "OPEN_IN_BAY",
    completionPercent: 20,
    reportedSymptoms: ["Front fork oil weeping on left shocker"],
    diagnosticFindings: [],
    advisoriesForNextVisit: [],
    lineItems: [],
    subtotalTaxableInr: 0,
    totalGstInr: 0,
    grandTotalInr: 0,
    amountPaidInr: 0,
    udhaarLoggedThisJobInr: 0,
    paymentMode: "UNPAID",
    lastVoiceUtterance: "Gaadi 1904 Honda Activa bay mein liya",
    lastSpokenReadbackHindi:
      "Gaadi 1904 Honda Activa 6G bay mein khuli hai. Koi purana udhaar baaki nahi hai.",
    lastSpokenReadbackEnglish:
      "Bay 1904 (Honda Activa 6G) is open. No pending udhaar balance.",
    createdAtIso: nowIso,
    updatedAtIso: nowIso
  };

  const job8812: JobCard = {
    jobId: "JC-8812-103",
    workshopId: DEFAULT_WORKSHOP_ID,
    vehicleRegNormalized: "KL39K8812",
    status: "OPEN_IN_BAY",
    completionPercent: 20,
    reportedSymptoms: ["Clutch cable tight, self starter slipping"],
    diagnosticFindings: [],
    advisoriesForNextVisit: [],
    lineItems: [],
    subtotalTaxableInr: 0,
    totalGstInr: 0,
    grandTotalInr: 0,
    amountPaidInr: 0,
    udhaarLoggedThisJobInr: 0,
    paymentMode: "UNPAID",
    lastVoiceUtterance: "Gaadi 8812 auto bay mein kholi",
    lastSpokenReadbackHindi:
      "Gaadi 8812 TVS King Auto bay mein khuli hai. Purana udhaar 150 rupaye baaki hai.",
    lastSpokenReadbackEnglish:
      "Bay 8812 (TVS King Auto-Rickshaw) is open. Prior udhaar: Rs 150.",
    createdAtIso: nowIso,
    updatedAtIso: nowIso
  };

  const vehicles: Record<string, VehicleRecord> = {
    KL07CD4821: {
      workshopId: DEFAULT_WORKSHOP_ID,
      vehicleRegNormalized: "KL07CD4821",
      vehicleRegDisplay: "KL-07-CD-4821",
      shortCode: "4821",
      makeModel: "Bajaj Pulsar 150",
      vehicleCategory: "TWO_WHEELER",
      customerName: "Raju Nair",
      customerWhatsappE164: "+919847012345",
      customerPhoneDisplay: "+91 98470-12345",
      activeJobCardId: job4821.jobId,
      totalCumulativeUdhaarInr: 200,
      pastServiceHistory: [
        {
          visitId: "HIST-4821-PREV",
          visitDateIso: "2026-08-18T10:30:00.000Z",
          odometerKm: 34210,
          whatWentWrong: [
            "Heavy clutch slippage in 3rd and 4th gear",
            "High engine RPM with low pickup on incline"
          ],
          whatWasFixedAndPartsReplaced: [
            "Clutch Friction Plate Assembly (Rs 680)",
            "Clutch Cable Replacement (Rs 140)",
            "4T Engine Oil 20W40 Top-Up (Rs 420)"
          ],
          advisoriesLoggedForNextVisit: [
            "Chain sprocket kit teeth showing wear - replace on next service"
          ],
          totalBillInr: 1240,
          paidInr: 1040,
          udhaarBalanceInr: 200
        }
      ],
      createdAtIso: "2026-08-18T10:00:00.000Z",
      lastVisitedIso: nowIso
    },
    KL07BH1904: {
      workshopId: DEFAULT_WORKSHOP_ID,
      vehicleRegNormalized: "KL07BH1904",
      vehicleRegDisplay: "KL-07-BH-1904",
      shortCode: "1904",
      makeModel: "Honda Activa 6G",
      vehicleCategory: "TWO_WHEELER",
      customerName: "Meera Thomas",
      customerWhatsappE164: "+919847155440",
      customerPhoneDisplay: "+91 98471-55440",
      activeJobCardId: job1904.jobId,
      totalCumulativeUdhaarInr: 0,
      pastServiceHistory: [
        {
          visitId: "HIST-1904-PREV",
          visitDateIso: "2026-09-05T11:15:00.000Z",
          odometerKm: 18600,
          whatWentWrong: ["Squealing rear brake during monsoon"],
          whatWasFixedAndPartsReplaced: [
            "Rear Brake Shoe Set (Rs 260)",
            "Air Filter Foam Element (Rs 180)"
          ],
          advisoriesLoggedForNextVisit: [
            "Inspect left front shocker seal on next service"
          ],
          totalBillInr: 440,
          paidInr: 440,
          udhaarBalanceInr: 0
        }
      ],
      createdAtIso: "2026-09-05T11:00:00.000Z",
      lastVisitedIso: nowIso
    },
    KL39K8812: {
      workshopId: DEFAULT_WORKSHOP_ID,
      vehicleRegNormalized: "KL39K8812",
      vehicleRegDisplay: "KL-39-K-8812",
      shortCode: "8812",
      makeModel: "TVS King Auto-Rickshaw",
      vehicleCategory: "AUTO_RICKSHAW",
      customerName: "Salim K.",
      customerWhatsappE164: "+919744088120",
      customerPhoneDisplay: "+91 97440-88120",
      activeJobCardId: job8812.jobId,
      totalCumulativeUdhaarInr: 150,
      pastServiceHistory: [
        {
          visitId: "HIST-8812-PREV",
          visitDateIso: "2026-10-02T08:45:00.000Z",
          odometerKm: 62900,
          whatWentWrong: ["Engine misfiring and weak horn"],
          whatWasFixedAndPartsReplaced: [
            "Spark Plug NGK Standard (Rs 160)",
            "Voltage Regulator Rectifier (Rs 340)"
          ],
          advisoriesLoggedForNextVisit: [
            "Check self-starter one-way clutch bendix gear soon"
          ],
          totalBillInr: 500,
          paidInr: 350,
          udhaarBalanceInr: 150
        }
      ],
      createdAtIso: "2026-10-02T08:30:00.000Z",
      lastVisitedIso: nowIso
    }
  };

  return {
    workshopId: DEFAULT_WORKSHOP_ID,
    workshopName: DEFAULT_WORKSHOP_NAME,
    activeBayVehicleReg: "KL07CD4821",
    vehicles,
    jobCards: {
      [job4821.jobId]: job4821,
      [job1904.jobId]: job1904,
      [job8812.jobId]: job8812
    },
    dispatches: [],
    lastUpdatedIso: nowIso
  };
}

export function loadDatabaseState(): AuttoDatabaseState {
  if (inMemoryFallbackState) {
    return structuredClone(inMemoryFallbackState);
  }

  if (fs.existsSync(DB_FILE)) {
    const raw = fs.readFileSync(DB_FILE, "utf-8");
    let parsed: AuttoDatabaseState | null = null;
    try {
      parsed = JSON.parse(raw) as AuttoDatabaseState;
    } catch {
      parsed = null;
    }

    if (
      !parsed ||
      typeof parsed.vehicles !== "object" ||
      !parsed.vehicles ||
      typeof parsed.jobCards !== "object" ||
      !parsed.jobCards ||
      !Array.isArray(parsed.dispatches)
    ) {
      // A truncated file means a crash mid-write. Starting again on seed data
      // would look fine while every real bill is gone, so keep the evidence and
      // refuse to run until someone looks at it.
      const corruptPath = `${DB_FILE}.corrupt-${Date.now()}`;
      fs.renameSync(DB_FILE, corruptPath);
      throw new Error(
        `Workshop database is unreadable. Saved as ${path.basename(corruptPath)}. Restore a backup before billing again.`
      );
    }

    inMemoryFallbackState = parsed;
    return structuredClone(parsed);
  }

  const seeded = createSeedDatabaseState();
  saveDatabaseState(seeded);
  return structuredClone(seeded);
}

// shortcut: history is never pruned and the whole file is rewritten per save.
// That is right for one workshop; move to SQLite when history passes a few
// thousand rows or saves start to feel slow.
export function saveDatabaseState(
  state: AuttoDatabaseState
): AuttoDatabaseState {
  const stamped: AuttoDatabaseState = {
    ...state,
    lastUpdatedIso: new Date().toISOString()
  };

  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  // Write beside the real file, then rename. A crash mid-write then leaves the
  // previous save intact, instead of a truncated file that reads as corrupt.
  const tmpFile = `${DB_FILE}.tmp`;
  // Owner-only: the file holds customer names and phone numbers.
  fs.writeFileSync(tmpFile, JSON.stringify(stamped, null, 2), {
    encoding: "utf-8",
    mode: 0o600
  });
  fs.renameSync(tmpFile, DB_FILE);

  inMemoryFallbackState = structuredClone(stamped);

  return stamped;
}

export function resetDatabaseToSeed(): AuttoDatabaseState {
  const fresh = createSeedDatabaseState();
  return saveDatabaseState(fresh);
}

/**
 * Finds a vehicle scoped strictly to state.workshopId (LOX-04) by full plate or 4-digit shortCode (PAT-02).
 * Disambiguates duplicate 4-digit codes using vehicleModelHint if provided.
 */
export function findVehicleBySpokenIdentifier(
  state: AuttoDatabaseState,
  spokenIdentifier: string | null | undefined,
  modelHint?: string | null
): VehicleRecord | null {
  if (!spokenIdentifier || !spokenIdentifier.trim()) return null;

  const normalized = normalizeVehiclePlate(spokenIdentifier);
  const workshopVehicles = Object.values(state.vehicles).filter(
    (v) => v.workshopId === state.workshopId
  );

  // 1. Exact normalized full plate match
  const exactMatch = workshopVehicles.find(
    (v) => v.vehicleRegNormalized === normalized.normalizedPlate
  );
  if (exactMatch) return exactMatch;

  // 2. Match by 4-digit shortCode (PAT-02)
  const shortMatches = workshopVehicles.filter(
    (v) => v.shortCode === normalized.shortCode
  );
  if (shortMatches.length === 1) {
    return shortMatches[0];
  }

  if (shortMatches.length > 1 && modelHint) {
    const hintLower = modelHint.toLowerCase();
    const modelMatched = shortMatches.find((v) =>
      v.makeModel.toLowerCase().includes(hintLower)
    );
    if (modelMatched) return modelMatched;
  }

  return shortMatches[0] || null;
}

/**
 * Registers a brand-new vehicle or opens/activates an existing vehicle bay in the workshop.
 */
export function upsertVehicleAndOpenBay(
  state: AuttoDatabaseState,
  params: {
    spokenIdentifier: string;
    makeModelHint?: string | null;
    customerPhoneSpoken?: string | null;
    customerNameSpoken?: string | null;
  }
): {
  vehicle: VehicleRecord;
  jobCard: JobCard;
  isReturningVehicle: boolean;
} {
  const nowIso = new Date().toISOString();
  const existing = findVehicleBySpokenIdentifier(
    state,
    params.spokenIdentifier,
    params.makeModelHint
  );

  const normalizedPhone = normalizeIndianPhoneE164(params.customerPhoneSpoken);

  if (existing) {
    if (normalizedPhone) {
      existing.customerWhatsappE164 = normalizedPhone.e164;
      existing.customerPhoneDisplay = normalizedPhone.display;
    }
    if (params.customerNameSpoken && params.customerNameSpoken.trim()) {
      existing.customerName = params.customerNameSpoken.trim();
    }
    existing.lastVisitedIso = nowIso;
    state.activeBayVehicleReg = existing.vehicleRegNormalized;

    let jobCard = existing.activeJobCardId
      ? state.jobCards[existing.activeJobCardId]
      : undefined;

    if (!jobCard || jobCard.status === "COMPLETED_SENT") {
      const newJobId = `JC-${existing.shortCode}-${Date.now()
        .toString()
        .slice(-3)}`;
      jobCard = {
        jobId: newJobId,
        workshopId: state.workshopId,
        vehicleRegNormalized: existing.vehicleRegNormalized,
        status: "OPEN_IN_BAY",
        completionPercent: 20,
        reportedSymptoms: [],
        diagnosticFindings: [],
        advisoriesForNextVisit: [],
        lineItems: [],
        subtotalTaxableInr: 0,
        totalGstInr: 0,
        grandTotalInr: 0,
        amountPaidInr: 0,
        udhaarLoggedThisJobInr: 0,
        paymentMode: "UNPAID",
        lastVoiceUtterance: "",
        lastSpokenReadbackHindi: "",
        lastSpokenReadbackEnglish: "",
        createdAtIso: nowIso,
        updatedAtIso: nowIso
      };
      state.jobCards[newJobId] = jobCard;
      existing.activeJobCardId = newJobId;
    }

    return {
      vehicle: existing,
      jobCard,
      isReturningVehicle: true
    };
  }

  // Brand-new vehicle registration
  const normalizedPlate = normalizeVehiclePlate(params.spokenIdentifier);
  const makeModel = params.makeModelHint?.trim() || "Two-Wheeler";
  const newJobId = `JC-${normalizedPlate.shortCode}-${Date.now()
    .toString()
    .slice(-3)}`;

  const newJobCard: JobCard = {
    jobId: newJobId,
    workshopId: state.workshopId,
    vehicleRegNormalized: normalizedPlate.normalizedPlate,
    status: "OPEN_IN_BAY",
    completionPercent: 20,
    reportedSymptoms: [],
    diagnosticFindings: [],
    advisoriesForNextVisit: [],
    lineItems: [],
    subtotalTaxableInr: 0,
    totalGstInr: 0,
    grandTotalInr: 0,
    amountPaidInr: 0,
    udhaarLoggedThisJobInr: 0,
    paymentMode: "UNPAID",
    lastVoiceUtterance: "",
    lastSpokenReadbackHindi: "",
    lastSpokenReadbackEnglish: "",
    createdAtIso: nowIso,
    updatedAtIso: nowIso
  };

  const newVehicle: VehicleRecord = {
    workshopId: state.workshopId,
    vehicleRegNormalized: normalizedPlate.normalizedPlate,
    vehicleRegDisplay: normalizedPlate.displayPlate,
    shortCode: normalizedPlate.shortCode,
    makeModel,
    vehicleCategory: inferVehicleCategory(makeModel),
    customerName: params.customerNameSpoken?.trim() || "Walk-In Customer",
    customerWhatsappE164: normalizedPhone?.e164 || "+919847011223",
    customerPhoneDisplay: normalizedPhone?.display || "+91 98470-11223",
    activeJobCardId: newJobId,
    totalCumulativeUdhaarInr: 0,
    pastServiceHistory: [],
    createdAtIso: nowIso,
    lastVisitedIso: nowIso
  };

  state.vehicles[newVehicle.vehicleRegNormalized] = newVehicle;
  state.jobCards[newJobId] = newJobCard;
  state.activeBayVehicleReg = newVehicle.vehicleRegNormalized;

  return {
    vehicle: newVehicle,
    jobCard: newJobCard,
    isReturningVehicle: false
  };
}

/**
 * Generates a concise spoken Hindi & English repeat-visit briefing for hands-free recall.
 */
export function buildSpokenHistoryRecallBriefing(vehicle: VehicleRecord): {
  hindiReadback: string;
  englishReadback: string;
} {
  const latestVisit = vehicle.pastServiceHistory[0];

  if (!latestVisit) {
    return {
      hindiReadback: `Gaadi ${vehicle.shortCode}, ${vehicle.makeModel} bay mein khuli hai. Yeh pehli visit hai, koi purana record nahi.`,
      englishReadback: `Bay ${vehicle.shortCode} (${vehicle.makeModel}) is open. First visit on record, no prior service history.`
    };
  }

  const lastFault =
    latestVisit.whatWentWrong[0] || "General service and inspection";
  const lastWork =
    latestVisit.whatWasFixedAndPartsReplaced[0] || "Standard service";
  const pendingWarning = latestVisit.advisoriesLoggedForNextVisit[0];

  const warningHindi = pendingWarning
    ? ` Warning likhi thi: ${pendingWarning}.`
    : "";
  const udhaarHindi =
    vehicle.totalCumulativeUdhaarInr > 0
      ? ` Purana udhaar ${vehicle.totalCumulativeUdhaarInr} rupaye baaki hai.`
      : " Koi purana udhaar baaki nahi hai.";

  const warningEnglish = pendingWarning
    ? ` Pending advisory: ${pendingWarning}.`
    : "";
  const udhaarEnglish =
    vehicle.totalCumulativeUdhaarInr > 0
      ? ` Prior udhaar balance: Rs ${vehicle.totalCumulativeUdhaarInr}.`
      : " No unpaid udhaar balance.";

  return {
    hindiReadback: `Gaadi ${vehicle.shortCode}, ${vehicle.makeModel}. Pichli baar problem thi: ${lastFault}. Kaam hua: ${lastWork}.${warningHindi}${udhaarHindi}`,
    englishReadback: `Vehicle ${vehicle.shortCode} (${vehicle.makeModel}). Last visit issue: ${lastFault}. Replaced: ${lastWork}.${warningEnglish}${udhaarEnglish}`
  };
}