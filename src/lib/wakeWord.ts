/**
 * Wake phrase matching, kept pure so it can be tested without a microphone.
 *
 * The speech service does not transcribe our brand. Say "hey autto" and it
 * usually returns "hey auto", sometimes "otto", rarely "autto". Bare "auto" is
 * NOT a wake phrase on its own, because this page is used on auto-rickshaws all
 * day ("8812 auto check karo"), so "auto" only counts after a lead-in word.
 */

const STRONG_WAKE = /\b(autto|otto|audo|aato|ottoh)\b/;
const PREFIXED_WAKE = /\b(hey|hay|oye|are|re|arre)\s+(auto|autto|otto|audo|aato|otter)\b/;

/** Lowercase, strip punctuation, collapse whitespace. */
export function normalizeWakeTranscript(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True when the transcript contains a wake phrase.
 *
 * `hey auto` and `autto` and `otto` all count. `auto rickshaw` does not.
 */
export function isWakePhrase(raw: string): boolean {
  const text = normalizeWakeTranscript(raw);
  if (!text) return false;
  if (STRONG_WAKE.test(text)) return true;
  return PREFIXED_WAKE.test(text);
}

/** Join speech results without gluing words together across result boundaries. */
export function joinSpeechResults(transcripts: readonly string[]): string {
  return transcripts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}
