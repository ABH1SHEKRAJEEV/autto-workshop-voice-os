/**
 * What the mechanic actually hears is decided in one function: brackets with
 * money stay, brackets with part specs go, and the line is capped under the
 * route limit. These checks fail if that behaviour changes silently.
 */
import assert from "node:assert";
import { compactForSpeech } from "../src/lib/ttsEngine";

const moneyLine = compactForSpeech(
  "Kaam hua: Clutch Friction Plate Assembly (Rs 680). Warning likhi thi.",
  false
);
assert.ok(moneyLine.includes("rupaye 680"), "money inside brackets must be spoken");

const specLine = compactForSpeech(
  "Maintenance Free Battery (4Ah / 5Ah) jud gaya.",
  false
);
assert.ok(!/Ah|5Ah|20W40/.test(specLine), "part specs must not be spoken");

const longLine = "Gaadi 4821, Bajaj Pulsar 150. " + "Kaam hua. ".repeat(40);
assert.ok(compactForSpeech(longLine, false).length <= 380, "speech cap is 380");

const threeSentences =
  "Gaadi 4821 ka report bhej diya. 600 jama. Purana udhaar 200 rupaye baaki hai.";
const spoken = compactForSpeech(threeSentences, false);
assert.ok(
  spoken.includes("Purana udhaar 200 rupaye baaki hai"),
  "the last sentence must survive, not just the first"
);

console.log("=== ALL 4 SPEECH COMPACTOR CHECKS PASSED ===");
