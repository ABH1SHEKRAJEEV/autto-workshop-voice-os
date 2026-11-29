// Wake phrase guardrails. The failure this file exists for: the speech service
// returns "hey auto" for our brand, and results arrive in separate slots that
// used to be concatenated without a space, so nothing ever matched.
import assert from "assert";
import { isWakePhrase, joinSpeechResults, normalizeWakeTranscript } from "@/lib/wakeWord";

let checks = 0;
function check(name: string, fn: () => void): void {
  fn();
  checks += 1;
  console.log(`[PASS] ${name}`);
}

check("The phrase the user actually says wakes the bar", () => {
  assert.strictEqual(isWakePhrase("hey autto"), true);
});

check("The transcription Chrome actually returns wakes the bar", () => {
  assert.strictEqual(isWakePhrase("hey auto"), true);
  assert.strictEqual(isWakePhrase("Hey Otto."), true);
  assert.strictEqual(isWakePhrase("are auto"), true);
});

check("Bare auto does not wake the bar on an auto-rickshaw job", () => {
  assert.strictEqual(isWakePhrase("auto rickshaw 8812 check karo"), false);
  assert.strictEqual(isWakePhrase("8812 auto"), false);
  assert.strictEqual(isWakePhrase("whatsapp kar do"), false);
  assert.strictEqual(isWakePhrase("automatic"), false);
});

check("Separate result slots are joined with a space", () => {
  assert.strictEqual(joinSpeechResults(["hey", "autto"]), "hey autto");
  assert.strictEqual(isWakePhrase(joinSpeechResults(["hey", "autto"])), true);
  assert.strictEqual(joinSpeechResults(["", "  ", "otto"]), "otto");
});

check("Punctuation and case never break the match", () => {
  assert.strictEqual(normalizeWakeTranscript("  HEY,   Autto!!  "), "hey autto");
  assert.strictEqual(isWakePhrase("...hey, autto..."), true);
  assert.strictEqual(isWakePhrase(""), false);
  assert.strictEqual(isWakePhrase("   "), false);
});

check("A wake phrase inside a longer instruction still fires", () => {
  assert.strictEqual(isWakePhrase("hey autto 4821 check karo"), true);
});

console.log(`\n=== ALL ${checks} WAKE WORD CHECKS PASSED ===`);
