import Fuse from "fuse.js";
import { WORKSHOP_CATALOG } from "@/data/workshopCatalog";
import {
  HistoricalServiceRecord,
  JobCard,
  LineItem,
  SpokenPartOrLaborInput,
  VehicleRecord,
  WorkshopCatalogSku
} from "@/types/autto";

const catalogFuse = new Fuse(WORKSHOP_CATALOG, {
  keys: [
    { name: "slangAliases", weight: 0.75 },
    { name: "canonicalName", weight: 0.25 }
  ],
  threshold: 0.36,
  includeScore: true,
  ignoreLocation: true,
  minMatchCharLength: 3
});

/**
 * Deterministically back-calculates taxable base and GST from an Indian tax-inclusive MRP amount (LOX-02).
 * Guarantees taxableAmountInr + gstAmountInr === lineTotalInr to 2 decimal places.
 */
export function calculateInclusiveGstSplit(
  lineTotalInr: number,
  gstRatePercent: number
): {
  taxableAmountInr: number;
  gstAmountInr: number;
  lineTotalInr: number;
} {
  const safeTotal = Math.max(0, Number(lineTotalInr.toFixed(2)));
  if (gstRatePercent <= 0) {
    return {
      taxableAmountInr: safeTotal,
      gstAmountInr: 0,
      lineTotalInr: safeTotal
    };
  }

  const divisor = 1 + gstRatePercent / 100;
  const taxableAmountInr = Number((safeTotal / divisor).toFixed(2));
  const gstAmountInr = Number((safeTotal - taxableAmountInr).toFixed(2));

  return {
    taxableAmountInr,
    gstAmountInr,
    lineTotalInr: safeTotal
  };
}

/**
 * Resolves a spoken Hinglish/regional spare-part term to a catalog SKU using exact alias lookup
 * followed by Fuse.js phonetic fuzzy matching.
 */
export function resolveSpokenPartToCatalog(rawSpokenTerm: string): {
  matchedSku: WorkshopCatalogSku | null;
  confidence: number;
  matchType: "EXACT" | "FUZZY" | "NONE";
} {
  const clean = rawSpokenTerm.trim().toLowerCase();
  if (!clean) {
    return { matchedSku: null, confidence: 0, matchType: "NONE" };
  }

  // Tier 1: Exact alias or canonical match
  for (const sku of WORKSHOP_CATALOG) {
    if (sku.canonicalName.toLowerCase() === clean) {
      return { matchedSku: sku, confidence: 1, matchType: "EXACT" };
    }
    for (const alias of sku.slangAliases) {
      if (alias.toLowerCase() === clean) {
        return { matchedSku: sku, confidence: 1, matchType: "EXACT" };
      }
    }
  }

  // Tier 2: Substring alias match for multi-word spoken terms
  for (const sku of WORKSHOP_CATALOG) {
    for (const alias of sku.slangAliases) {
      const aliasLower = alias.toLowerCase();
      if (aliasLower.length >= 4 && clean.includes(aliasLower)) {
        return { matchedSku: sku, confidence: 0.92, matchType: "EXACT" };
      }
    }
  }

  // Tier 3: Fuse.js fuzzy match for accented/misheard slang
  const fuzzyResults = catalogFuse.search(clean);
  if (fuzzyResults.length > 0) {
    const top = fuzzyResults[0];
    const score = top.score ?? 1;
    const confidence = Number((1 - score).toFixed(2));
    if (confidence >= 0.64) {
      return {
        matchedSku: top.item,
        confidence,
        matchType: "FUZZY"
      };
    }
  }

  return { matchedSku: null, confidence: 0, matchType: "NONE" };
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Deterministically recomputes all JobCard monetary totals and Zeigarnik completion progress (LOX-02).
 */
export function recalculateJobCardTotals(jobCard: JobCard): JobCard {
  let subtotalTaxable = 0;
  let totalGst = 0;
  let grandTotal = 0;

  for (const item of jobCard.lineItems) {
    const rowTotal = Number((item.unitPriceInr * item.quantity).toFixed(2));
    const split = calculateInclusiveGstSplit(rowTotal, item.gstRatePercent);
    item.taxableAmountInr = split.taxableAmountInr;
    item.gstAmountInr = split.gstAmountInr;
    item.lineTotalInr = split.lineTotalInr;

    subtotalTaxable += split.taxableAmountInr;
    totalGst += split.gstAmountInr;
    grandTotal += split.lineTotalInr;
  }

  jobCard.subtotalTaxableInr = Number(subtotalTaxable.toFixed(2));
  jobCard.totalGstInr = Number(totalGst.toFixed(2));
  jobCard.grandTotalInr = Number(grandTotal.toFixed(2));

  // Zeigarnik completion percentage milestones: 20% -> 45% -> 70% -> 85% -> 100%
  if (jobCard.status === "COMPLETED_SENT") {
    jobCard.completionPercent = 100;
  } else {
    let pct = 20;
    if (
      jobCard.reportedSymptoms.length > 0 ||
      jobCard.diagnosticFindings.length > 0
    ) {
      pct += 25;
    }
    if (jobCard.lineItems.length > 0) {
      pct += 25;
    }
    if (jobCard.advisoriesForNextVisit.length > 0) {
      pct += 15;
    }
    jobCard.completionPercent = Math.min(85, pct);
  }

  return jobCard;
}

/**
 * Logs spoken symptoms, diagnostic work, next-visit advisories, and spare parts onto a JobCard.
 * Applies PAT-03 Ad-Hoc Fallback whenever an unlisted custom repair includes a spoken price.
 */
export function applySpokenDiagnosisAndParts(
  jobCard: JobCard,
  params: {
    rawUtterance: string;
    reportedSymptoms?: string[];
    diagnosticFindings?: string[];
    advisoriesForNextVisit?: string[];
    itemsToAdd?: SpokenPartOrLaborInput[];
  }
): {
  updatedJobCard: JobCard;
  addedItems: LineItem[];
  hindiReadback: string;
  englishReadback: string;
} {
  const nowIso = new Date().toISOString();

  for (const symptom of params.reportedSymptoms || []) {
    const clean = symptom.trim();
    if (clean && !jobCard.reportedSymptoms.includes(clean)) {
      jobCard.reportedSymptoms.push(clean);
    }
  }

  for (const finding of params.diagnosticFindings || []) {
    const clean = finding.trim();
    if (clean && !jobCard.diagnosticFindings.includes(clean)) {
      jobCard.diagnosticFindings.push(clean);
    }
  }

  for (const advisory of params.advisoriesForNextVisit || []) {
    const clean = advisory.trim();
    if (clean && !jobCard.advisoriesForNextVisit.includes(clean)) {
      jobCard.advisoriesForNextVisit.push(clean);
    }
  }

  const addedItems: LineItem[] = [];

  for (const spokenItem of params.itemsToAdd || []) {
    const resolution = resolveSpokenPartToCatalog(spokenItem.rawSpokenTerm);
    const qty = Math.max(1, spokenItem.quantity || 1);

    if (resolution.matchedSku) {
      const sku = resolution.matchedSku;

      // A completed labour operation is billed once per open job card. The demo
      // utterance re-states work already logged on the card ("carburettor jam
      // tha, clean kiya"), and billing it twice charged the same Rs 180 twice
      // (Rs 1420 instead of the Rs 1240 the Round 1 spec step 2 describes).
      // Parts are never deduped: speaking the same part again is a real
      // additional fitting.
      const alreadyBilledLabour =
        sku.category === "LABOUR" &&
        jobCard.lineItems.some((line) => line.matchedSkuId === sku.skuId);
      if (alreadyBilledLabour) {
        continue;
      }

      const unitPrice =
        spokenItem.spokenUnitPriceInr !== null &&
        spokenItem.spokenUnitPriceInr !== undefined &&
        spokenItem.spokenUnitPriceInr > 0
          ? spokenItem.spokenUnitPriceInr
          : sku.defaultUnitPriceInr;

      const split = calculateInclusiveGstSplit(
        unitPrice * qty,
        sku.gstRatePercent
      );

      const newLine: LineItem = {
        itemId: `LI-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        matchedSkuId: sku.skuId,
        canonicalName: sku.canonicalName,
        spokenTerm: spokenItem.rawSpokenTerm,
        category: sku.category,
        quantity: qty,
        unitPriceInr: unitPrice,
        hsnSacCode: sku.hsnSacCode,
        gstRatePercent: sku.gstRatePercent,
        taxableAmountInr: split.taxableAmountInr,
        gstAmountInr: split.gstAmountInr,
        lineTotalInr: split.lineTotalInr,
        isAdHocFallback: false,
        addedAtIso: nowIso
      };

      jobCard.lineItems.push(newLine);
      addedItems.push(newLine);
    } else if (
      spokenItem.spokenUnitPriceInr !== null &&
      spokenItem.spokenUnitPriceInr !== undefined &&
      spokenItem.spokenUnitPriceInr > 0
    ) {
      // PAT-03 Ad-Hoc Priced Item Fallback
      const unitPrice = spokenItem.spokenUnitPriceInr;
      const gstRate = 18;
      const split = calculateInclusiveGstSplit(unitPrice * qty, gstRate);

      const adHocLine: LineItem = {
        itemId: `LI-ADHOC-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        matchedSkuId: null,
        canonicalName: toTitleCase(spokenItem.rawSpokenTerm),
        spokenTerm: spokenItem.rawSpokenTerm,
        category: spokenItem.categoryHint || "LABOUR",
        quantity: qty,
        unitPriceInr: unitPrice,
        hsnSacCode: "9987",
        gstRatePercent: gstRate,
        taxableAmountInr: split.taxableAmountInr,
        gstAmountInr: split.gstAmountInr,
        lineTotalInr: split.lineTotalInr,
        isAdHocFallback: true,
        addedAtIso: nowIso
      };

      jobCard.lineItems.push(adHocLine);
      addedItems.push(adHocLine);
    }
  }

  recalculateJobCardTotals(jobCard);
  jobCard.lastVoiceUtterance = params.rawUtterance;
  jobCard.updatedAtIso = nowIso;

  const shortCode = jobCard.vehicleRegNormalized.slice(-4);
  const itemSummary =
    addedItems.length > 0
      ? addedItems
          .map((i) =>
            i.quantity > 1
              ? `${i.quantity} ${i.canonicalName}`
              : i.canonicalName
          )
          .join(", ")
      : "diagnostic note";

  const hindiReadback =
    addedItems.length > 0
      ? `Gaadi ${shortCode} mein ${itemSummary} jud gaya. Ab kul bill ${jobCard.grandTotalInr} rupaye hai.`
      : `Gaadi ${shortCode} par diagnostic report aur warning save ho gayi. Kul bill ${jobCard.grandTotalInr} rupaye.`;

  const englishReadback =
    addedItems.length > 0
      ? `Logged ${itemSummary} on Bay ${shortCode}. Running total: Rs ${jobCard.grandTotalInr}.`
      : `Saved diagnostic notes on Bay ${shortCode}. Running total: Rs ${jobCard.grandTotalInr}.`;

  jobCard.lastSpokenReadbackHindi = hindiReadback;
  jobCard.lastSpokenReadbackEnglish = englishReadback;

  return {
    updatedJobCard: jobCard,
    addedItems,
    hindiReadback,
    englishReadback
  };
}

/**
 * Deterministic voice correction / undo handler.
 * Updates a matched line item's unit price or removes the last logged line item.
 */
export function applyVoiceCorrectionOrUndo(
  jobCard: JobCard,
  params: {
    rawUtterance: string;
    targetTerm?: string | null;
    correctedUnitPriceInr?: number | null;
    removeLastItem?: boolean;
  }
): {
  updatedJobCard: JobCard;
  hindiReadback: string;
  englishReadback: string;
} {
  const nowIso = new Date().toISOString();
  const shortCode = jobCard.vehicleRegNormalized.slice(-4);

  if (jobCard.lineItems.length === 0) {
    const hindiReadback = `Gaadi ${shortCode} par hatane ke liye koi item nahi hai.`;
    const englishReadback = `No line items exist on Bay ${shortCode} to correct or remove.`;
    jobCard.lastSpokenReadbackHindi = hindiReadback;
    jobCard.lastSpokenReadbackEnglish = englishReadback;
    return { updatedJobCard: jobCard, hindiReadback, englishReadback };
  }

  // Resolve target item index from the end of the array
  let targetIndex = jobCard.lineItems.length - 1;
  if (params.targetTerm) {
    const termLower = params.targetTerm.toLowerCase();
    const resolvedTarget = resolveSpokenPartToCatalog(params.targetTerm);

    for (let i = jobCard.lineItems.length - 1; i >= 0; i--) {
      const item = jobCard.lineItems[i];
      const matchesName =
        item.spokenTerm.toLowerCase().includes(termLower) ||
        item.canonicalName.toLowerCase().includes(termLower);
      const matchesSku =
        resolvedTarget.matchedSku !== null &&
        item.matchedSkuId === resolvedTarget.matchedSku.skuId;

      if (matchesName || matchesSku) {
        targetIndex = i;
        break;
      }
    }
  }

  let hindiReadback = "";
  let englishReadback = "";

  if (
    params.correctedUnitPriceInr !== null &&
    params.correctedUnitPriceInr !== undefined &&
    params.correctedUnitPriceInr > 0
  ) {
    const targetItem = jobCard.lineItems[targetIndex];
    const oldUnitPrice = targetItem.unitPriceInr;
    targetItem.unitPriceInr = params.correctedUnitPriceInr;
    recalculateJobCardTotals(jobCard);

    hindiReadback = `Sudhaar ho gaya: ${targetItem.canonicalName} ${oldUnitPrice} ke bajaye ${targetItem.unitPriceInr} rupaye kar diya. Ab kul bill ${jobCard.grandTotalInr} rupaye hai.`;
    englishReadback = `Updated ${targetItem.canonicalName} from Rs ${oldUnitPrice} to Rs ${targetItem.unitPriceInr}. New total: Rs ${jobCard.grandTotalInr}.`;
  } else if (params.removeLastItem || params.correctedUnitPriceInr === null) {
    const [removed] = jobCard.lineItems.splice(targetIndex, 1);
    recalculateJobCardTotals(jobCard);

    hindiReadback = `${removed.canonicalName} hata diya gaya. Ab kul bill ${jobCard.grandTotalInr} rupaye hai.`;
    englishReadback = `Removed ${removed.canonicalName} (Rs ${removed.lineTotalInr}). New total: Rs ${jobCard.grandTotalInr}.`;
  }

  jobCard.lastVoiceUtterance = params.rawUtterance;
  jobCard.lastSpokenReadbackHindi = hindiReadback;
  jobCard.lastSpokenReadbackEnglish = englishReadback;
  jobCard.updatedAtIso = nowIso;

  return {
    updatedJobCard: jobCard,
    hindiReadback,
    englishReadback
  };
}

/**
 * Settles a JobCard for WhatsApp billing, splits paymentCollectedInr vs udhaarLoggedThisJobInr,
 * and idempotently archives the visit into the vehicle's longitudinal service history (KAR-02).
 */
export function settleJobCardAndArchiveHistory(
  vehicle: VehicleRecord,
  jobCard: JobCard,
  params: {
    rawUtterance: string;
    paymentCollectedInr?: number | null;
    paymentMode?: "UPI" | "CASH" | "MIXED" | "UDHAAR_ONLY" | null;
  }
): {
  updatedVehicle: VehicleRecord;
  updatedJobCard: JobCard;
  hindiReadback: string;
  englishReadback: string;
} {
  const wasAlreadySettled = jobCard.status === "COMPLETED_SENT";
  const previousJobUdhaar = wasAlreadySettled
    ? jobCard.udhaarLoggedThisJobInr
    : 0;

  recalculateJobCardTotals(jobCard);

  const paid =
    params.paymentCollectedInr !== null &&
    params.paymentCollectedInr !== undefined
      ? Math.min(jobCard.grandTotalInr, Math.max(0, params.paymentCollectedInr))
      : wasAlreadySettled
      ? jobCard.amountPaidInr
      : jobCard.grandTotalInr;

  const newUdhaarThisJob = Number((jobCard.grandTotalInr - paid).toFixed(2));
  const udhaarDelta = Number((newUdhaarThisJob - previousJobUdhaar).toFixed(2));

  jobCard.amountPaidInr = paid;
  jobCard.udhaarLoggedThisJobInr = newUdhaarThisJob;
  jobCard.paymentMode =
    params.paymentMode || (newUdhaarThisJob > 0 ? "MIXED" : "UPI");
  jobCard.status = "COMPLETED_SENT";
  jobCard.completionPercent = 100;
  jobCard.lastVoiceUtterance = params.rawUtterance;
  jobCard.updatedAtIso = new Date().toISOString();

  const historyEntry: HistoricalServiceRecord = {
    visitId: `HIST-${jobCard.jobId}`,
    visitDateIso: jobCard.updatedAtIso,
    odometerKm: null,
    whatWentWrong:
      jobCard.reportedSymptoms.length > 0
        ? [...jobCard.reportedSymptoms]
        : ["General workshop repair and inspection"],
    whatWasFixedAndPartsReplaced: [
      ...jobCard.diagnosticFindings,
      ...jobCard.lineItems.map(
        (item) => `${item.canonicalName} (Rs ${item.lineTotalInr})`
      )
    ],
    advisoriesLoggedForNextVisit: [...jobCard.advisoriesForNextVisit],
    totalBillInr: jobCard.grandTotalInr,
    paidInr: paid,
    udhaarBalanceInr: newUdhaarThisJob
  };

  // KAR-02 Idempotency Guard: Update existing history entry if re-dispatching the same jobCard
  const existingHistoryIdx = vehicle.pastServiceHistory.findIndex(
    (h) => h.visitId === `HIST-${jobCard.jobId}`
  );
  if (existingHistoryIdx >= 0) {
    vehicle.pastServiceHistory[existingHistoryIdx] = historyEntry;
  } else {
    vehicle.pastServiceHistory.unshift(historyEntry);
  }

  vehicle.totalCumulativeUdhaarInr = Math.max(
    0,
    Number((vehicle.totalCumulativeUdhaarInr + udhaarDelta).toFixed(2))
  );
  vehicle.lastVisitedIso = jobCard.updatedAtIso;

  const udhaarHindi =
    newUdhaarThisJob > 0
      ? `${paid} jama, baaki ${newUdhaarThisJob} rupaye udhaar khate mein likh diya.`
      : `Poora ${paid} rupaye jama ho gaya.`;

  const hindiReadback = `Gaadi ${vehicle.shortCode} ka diagnostic report aur ${jobCard.grandTotalInr} rupaye ka bill customer ke WhatsApp par bhej diya. ${udhaarHindi}`;
  const englishReadback = `Dispatched diagnostic report and Rs ${jobCard.grandTotalInr} bill to ${vehicle.customerPhoneDisplay} on WhatsApp. Paid: Rs ${paid}, Udhaar logged: Rs ${newUdhaarThisJob}.`;

  jobCard.lastSpokenReadbackHindi = hindiReadback;
  jobCard.lastSpokenReadbackEnglish = englishReadback;

  return {
    updatedVehicle: vehicle,
    updatedJobCard: jobCard,
    hindiReadback,
    englishReadback
  };
}