import assert from "assert";
import {
  normalizeIndianPhoneE164,
  normalizeVehiclePlate,
  replaceSpokenDigitWords
} from "../src/lib/plateNormalizer";
import {
  buildSpokenHistoryRecallBriefing,
  createSeedDatabaseState,
  findVehicleBySpokenIdentifier
} from "../src/lib/db";
import {
  applySpokenDiagnosisAndParts,
  applyVoiceCorrectionOrUndo,
  resolveSpokenPartToCatalog,
  settleJobCardAndArchiveHistory
} from "../src/lib/billingEngine";

function runTask1Verification(): void {
  console.log("=== AUTTO TASK 1 CORE VERIFICATION (6 INVARIANTS) ===");

  // 1. RTO Plate Normalization & Spoken Hindi Digits (PAT-02)
  const plate1 = normalizeVehiclePlate("kl 7 cd 4821");
  assert.strictEqual(plate1.normalizedPlate, "KL07CD4821");
  assert.strictEqual(plate1.displayPlate, "KL-07-CD-4821");
  assert.strictEqual(plate1.shortCode, "4821");
  assert.strictEqual(plate1.isFullRtoPlate, true);

  const spokenDigits = replaceSpokenDigitWords("gaadi chaar aath do ek");
  assert.ok(spokenDigits.includes("4 8 2 1"));
  console.log("[PASS] 1. RTO Plate & Spoken Hindi Digit Normalization");

  // 2. Indian Mobile E.164 Validation (LOX-03)
  const validPhone = normalizeIndianPhoneE164("+91 98470-12345");
  assert.strictEqual(validPhone?.e164, "+919847012345");
  assert.strictEqual(validPhone?.display, "+91 98470-12345");

  const invalidPhone = normalizeIndianPhoneE164("1234567890");
  assert.strictEqual(invalidPhone, null);
  console.log("[PASS] 2. Indian Phone E.164 Validation");

  // 3. Seeded Vehicle Lookup & Repeat-Visit History Recall
  const db = createSeedDatabaseState();
  const vehicle = findVehicleBySpokenIdentifier(db, "4821");
  assert.ok(vehicle, "Seeded vehicle 4821 must exist");
  assert.strictEqual(vehicle.vehicleRegDisplay, "KL-07-CD-4821");
  assert.ok(vehicle.pastServiceHistory.length >= 1);

  const recall = buildSpokenHistoryRecallBriefing(vehicle);
  assert.ok(recall.hindiReadback.toLowerCase().includes("chain sprocket"));
  assert.ok(recall.englishReadback.toLowerCase().includes("4821"));
  console.log("[PASS] 3. Repeat-Visit History Recall for KL-07-CD-4821");

  // 4. Hinglish Slang Catalog Resolution
  const brakeMatch = resolveSpokenPartToCatalog("guddi pad");
  assert.strictEqual(brakeMatch.matchedSku?.skuId, "SKU-BRK-002");

  const oilMatch = resolveSpokenPartToCatalog("mobil oil");
  assert.strictEqual(oilMatch.matchedSku?.skuId, "SKU-LUB-001");

  const sealMatch = resolveSpokenPartToCatalog("shocker seal");
  assert.strictEqual(sealMatch.matchedSku?.skuId, "SKU-SUS-001");
  console.log("[PASS] 4. Hinglish Workshop Slang Resolution");

  // 5. Ad-Hoc Priced Item Fallback (PAT-03)
  const job = db.jobCards[vehicle.activeJobCardId!];
  assert.ok(job, "Active job card must exist for seeded vehicle 4821");

  applySpokenDiagnosisAndParts(job, {
    rawUtterance: "4821 mein silencer welding 250 rupaye kiya",
    itemsToAdd: [
      {
        rawSpokenTerm: "silencer welding",
        quantity: 1,
        spokenUnitPriceInr: 250,
        categoryHint: "LABOUR"
      }
    ]
  });

  const adHocItem = job.lineItems.find((i) => i.isAdHocFallback);
  assert.ok(adHocItem, "Unlisted priced item must be logged as ad-hoc fallback");
  assert.strictEqual(adHocItem.lineTotalInr, 250);
  console.log("[PASS] 5. PAT-03 Ad-Hoc Priced Item Fallback");

  // 6. Deterministic Billing, GST Inclusive Split, Voice Undo & Udhaar Settlement
  const freshDb = createSeedDatabaseState();
  const v4821 = findVehicleBySpokenIdentifier(freshDb, "4821")!;
  const j4821 = freshDb.jobCards[v4821.activeJobCardId!];

  // Seeded job starts with Rs 180 Carburettor Clean. Add 280 + 420 = 880.
  applySpokenDiagnosisAndParts(j4821, {
    rawUtterance: "4821 mein rear brake shoe 280 aur mobil oil 420 daala",
    itemsToAdd: [
      {
        rawSpokenTerm: "rear brake shoe",
        quantity: 1,
        spokenUnitPriceInr: 280,
        categoryHint: "PART"
      },
      {
        rawSpokenTerm: "mobil oil",
        quantity: 1,
        spokenUnitPriceInr: 420,
        categoryHint: "CONSUMABLE"
      }
    ]
  });
  assert.strictEqual(j4821.grandTotalInr, 880);

  // Voice Undo: correct mobil oil 420 -> 390 => new total 850
  applyVoiceCorrectionOrUndo(j4821, {
    rawUtterance: "Arre galat, mobil oil 420 nahi 390 karo",
    targetTerm: "mobil oil",
    correctedUnitPriceInr: 390
  });
  assert.strictEqual(j4821.grandTotalInr, 850);

  // Verify taxable + GST equals lineTotalInr on every row
  for (const item of j4821.lineItems) {
    const reconstructed = Number(
      (item.taxableAmountInr + item.gstAmountInr).toFixed(2)
    );
    assert.strictEqual(reconstructed, item.lineTotalInr);
  }

  // Settle: 500 paid, 350 new udhaar + 200 prior udhaar = 550 total udhaar
  const settled = settleJobCardAndArchiveHistory(v4821, j4821, {
    rawUtterance: "4821 ka bill WhatsApp karo, 500 UPI aaya baaki udhaar",
    paymentCollectedInr: 500,
    paymentMode: "MIXED"
  });
  assert.strictEqual(settled.updatedJobCard.udhaarLoggedThisJobInr, 350);
  assert.strictEqual(settled.updatedVehicle.totalCumulativeUdhaarInr, 550);
  console.log("[PASS] 6. Deterministic Billing, GST Split, Voice Undo & Udhaar");

  console.log("=== ALL 6 TASK 1 INVARIANTS PASSED ===");
}

runTask1Verification();