import assert from "assert";
import { parseVoiceUtteranceDeterministically } from "../src/lib/intentParser";
import {
  applySpokenDiagnosisAndParts,
  applyVoiceCorrectionOrUndo,
  settleJobCardAndArchiveHistory
} from "../src/lib/billingEngine";
import {
  createSeedDatabaseState,
  findVehicleBySpokenIdentifier
} from "../src/lib/db";
import {
  buildLockedUpiPaymentPayload,
  generateUpiQrSvg
} from "../src/lib/upiGenerator";

function runEndToEndAuditSuite(): void {
  console.log("=== AUTTO KARPATHY + PONYTAIL E2E AUDIT SUITE ===");

  // 1. KAR-01: Cross-clause noun retention ("carburettor jam tha, clean kiya")
  const parsedMultiClause = parseVoiceUtteranceDeterministically(
    "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye aur engine oil 420 daala, agli baar chain sprocket badalna padega"
  );
  assert.strictEqual(parsedMultiClause.action, "LOG_DIAGNOSIS_AND_PARTS");
  assert.strictEqual(parsedMultiClause.spokenVehicleIdentifier, "4821");
  assert.strictEqual(parsedMultiClause.reportedSymptoms.length, 1);
  assert.strictEqual(parsedMultiClause.advisoriesForNextVisit.length, 1);
  assert.strictEqual(parsedMultiClause.itemsToAdd.length, 3);
  console.log(
    "[PASS] 1. KAR-01 Cross-Clause Noun Retention ('carburettor jam tha, clean kiya')"
  );

  // 2. Voice Undo Intent Extraction ("Arre galat, mobil oil 420 nahi 390 karo")
  const parsedUndo = parseVoiceUtteranceDeterministically(
    "Arre galat, mobil oil 420 nahi 390 karo"
  );
  assert.strictEqual(parsedUndo.action, "CORRECTION_UNDO");
  assert.strictEqual(parsedUndo.correctedUnitPriceInr, 390);
  console.log("[PASS] 2. Voice Undo NLU Extraction ('420 nahi 390 karo')");

  // 3. WhatsApp Bill & Udhaar Split NLU Extraction
  const parsedBill = parseVoiceUtteranceDeterministically(
    "4821 ka report aur bill WhatsApp karo, 500 UPI aaya baaki udhaar"
  );
  assert.strictEqual(parsedBill.action, "SEND_WHATSAPP_BILL");
  assert.strictEqual(parsedBill.paymentCollectedInr, 500);
  assert.strictEqual(parsedBill.paymentMode, "MIXED");
  console.log("[PASS] 3. WhatsApp Bill & Udhaar NLU Extraction");

  // 4. KAR-02: Idempotent Settlement Guard (Re-dispatch never double-counts udhaar)
  const state = createSeedDatabaseState();
  const vehicle = findVehicleBySpokenIdentifier(state, "4821")!;
  const job = state.jobCards[vehicle.activeJobCardId!];

  applySpokenDiagnosisAndParts(job, {
    rawUtterance: "rear brake shoe 280 aur mobil oil 420",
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

  applyVoiceCorrectionOrUndo(job, {
    rawUtterance: "mobil oil 420 nahi 390 karo",
    targetTerm: "mobil oil",
    correctedUnitPriceInr: 390
  });

  // Total is 180 + 280 + 390 = 850. Prior vehicle udhaar is 200.
  const firstSettle = settleJobCardAndArchiveHistory(vehicle, job, {
    rawUtterance:
      "4821 ka report aur bill WhatsApp karo, 500 UPI aaya baaki udhaar",
    paymentCollectedInr: 500,
    paymentMode: "MIXED"
  });
  assert.strictEqual(firstSettle.updatedVehicle.totalCumulativeUdhaarInr, 550);
  assert.strictEqual(firstSettle.updatedVehicle.pastServiceHistory.length, 2);

  // Trigger second settlement (re-dispatching WhatsApp receipt)
  const secondSettle = settleJobCardAndArchiveHistory(vehicle, job, {
    rawUtterance: "Re-dispatch WhatsApp bill",
    paymentCollectedInr: 500,
    paymentMode: "MIXED"
  });
  assert.strictEqual(secondSettle.updatedVehicle.totalCumulativeUdhaarInr, 550);
  assert.strictEqual(secondSettle.updatedVehicle.pastServiceHistory.length, 2);
  console.log(
    "[PASS] 4. KAR-02 Idempotent WhatsApp Re-Dispatch Guard (Zero Double-Counting)"
  );

  // 5. Server-Locked NPCI UPI Payload & 25x25 Deterministic QR Matrix
  const upi = buildLockedUpiPaymentPayload({
    amountInr: 350,
    vehicleRegDisplay: "KL-07-CD-4821",
    jobId: job.jobId
  });
  assert.ok(upi.upiUri.startsWith("upi://pay?pa=autocraftgarage%40okaxis"));

  const qrSvg = generateUpiQrSvg(upi.upiUri);
  assert.ok(qrSvg.startsWith("<svg"), "QR must be an SVG document");
  assert.ok(qrSvg.endsWith("</svg>"));
  // A real encoder reports a version with at least 21 modules per side and draws
  // the modules as one path, which a fake grid of divs never has.
  const side = Number((qrSvg.match(/viewBox="0 0 (\d+)/) || [])[1]);
  assert.ok(side >= 21 && side % 1 === 0, `unexpected QR size ${side}`);
  assert.ok(qrSvg.includes("<path"), "QR modules must be drawn");
  assert.strictEqual(generateUpiQrSvg(upi.upiUri), qrSvg);
  assert.notStrictEqual(generateUpiQrSvg(upi.upiUri + "x"), qrSvg);
  console.log(
    "[PASS] 5. LOX-03 Server-Locked UPI Payload & Scannable QR Encoding"
  );

  // 6. Round 1 spec step 2 arithmetic: the canonical demo utterance bills the
  // carburettor clean exactly once (it is already on the open card) and lands on
  // Rs 1240, then undo of 420 -> 390 lands on Rs 1210, then Rs 600 paid leaves
  // Rs 610 udhaar on top of the seeded Rs 200 = Rs 810.
  const specDb = createSeedDatabaseState();
  const specVehicle = findVehicleBySpokenIdentifier(specDb, "4821");
  assert.ok(specVehicle, "Seeded vehicle 4821 must resolve by short code");
  const specJobId = specVehicle.activeJobCardId;
  assert.ok(specJobId, "Seeded vehicle 4821 must have an active job card");
  const specJob = specDb.jobCards[specJobId];
  assert.ok(specJob, "Active job card must exist in the seeded database");
  const specUtterance =
    "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye, " +
    "do spark plug 180 rupaye aur mobil oil 420 daala, agli baar chain sprocket badalna padega";
  const specParsed = parseVoiceUtteranceDeterministically(specUtterance);
  applySpokenDiagnosisAndParts(specJob, {
    rawUtterance: specUtterance,
    reportedSymptoms: specParsed.reportedSymptoms,
    diagnosticFindings: specParsed.diagnosticFindings,
    advisoriesForNextVisit: specParsed.advisoriesForNextVisit,
    itemsToAdd: specParsed.itemsToAdd
  });

  const carbLines = specJob.lineItems.filter((item) =>
    item.canonicalName.toLowerCase().includes("carburettor")
  );
  assert.strictEqual(
    carbLines.length,
    1,
    "Carburettor labour must not be billed twice on the same job card"
  );
  assert.strictEqual(specJob.grandTotalInr, 1240);

  applyVoiceCorrectionOrUndo(specJob, {
    rawUtterance: "Arre galat, mobil oil 420 nahi 390 karo",
    targetTerm: "mobil oil",
    correctedUnitPriceInr: 390
  });
  assert.strictEqual(specJob.grandTotalInr, 1210);

  const specSettle = settleJobCardAndArchiveHistory(specVehicle, specJob, {
    rawUtterance: "4821 ka report aur bill WhatsApp karo, 600 UPI aaya baaki udhaar",
    paymentCollectedInr: 600,
    paymentMode: "MIXED"
  });
  assert.strictEqual(specSettle.updatedVehicle.totalCumulativeUdhaarInr, 810);
  console.log(
    "[PASS] 6. Round 1 Spec Arithmetic (Rs 1240 -> undo 1210 -> 610 new udhaar + 200 = 810)"
  );

  console.log("=== ALL E2E INVARIANTS PASSED ===");
}

runEndToEndAuditSuite();