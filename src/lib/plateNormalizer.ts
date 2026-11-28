/**
 * Indian RTO Vehicle Registration Plate & Phone Normalizer (PAT-02, LOX-03, KAR-04)
 * Handles Hinglish spoken digit words while preserving Hindi imperative verbs ("hata do", "bhej do", "kar do").
 */

const SPOKEN_DIGIT_MAP: Record<string, string> = {
  zero: "0",
  shunya: "0",
  sifr: "0",
  one: "1",
  ek: "1",
  two: "2",
  do: "2",
  three: "3",
  teen: "3",
  four: "4",
  chaar: "4",
  char: "4",
  five: "5",
  paanch: "5",
  panch: "5",
  six: "6",
  chhe: "6",
  che: "6",
  seven: "7",
  saat: "7",
  sat: "7",
  eight: "8",
  aath: "8",
  ath: "8",
  nine: "9",
  nau: "9"
};

/**
 * Hindi verb stems where a following "do" means "please do / give" rather than the number 2.
 * Example: "pichla hata do", "bill bhej do", "clean kar do", "udhaar likh do".
 */
const HINDI_VERBS_PRECEDING_DO = new Set([
  "hata",
  "kar",
  "bhej",
  "de",
  "bana",
  "likh",
  "daal",
  "dal",
  "laga",
  "rakh",
  "nikal",
  "badal",
  "chhod",
  "rok",
  "khol",
  "band"
]);

export interface NormalizedPlateResult {
  normalizedPlate: string;
  displayPlate: string;
  shortCode: string;
  isFullRtoPlate: boolean;
}

/**
 * Converts spoken Hindi/English digit sequences into numeric digits without corrupting Hindi verbs (KAR-04).
 */
export function replaceSpokenDigitWords(rawInput: string): string {
  if (!rawInput) return "";
  const tokens = rawInput.toLowerCase().trim().split(/[\s]+/);

  return tokens
    .map((rawToken, idx) => {
      const cleanedWord = rawToken.replace(/[^a-z0-9]/g, "");
      if (cleanedWord === "do" && idx > 0) {
        const prevWord = tokens[idx - 1].replace(/[^a-z0-9]/g, "");
        if (HINDI_VERBS_PRECEDING_DO.has(prevWord)) {
          return rawToken;
        }
      }

      const mappedDigit = SPOKEN_DIGIT_MAP[cleanedWord];
      if (mappedDigit !== undefined) {
        return rawToken.replace(cleanedWord, mappedDigit);
      }
      return rawToken;
    })
    .join(" ");
}

export function normalizeVehiclePlate(
  rawSpokenPlate: string
): NormalizedPlateResult {
  const digitConverted = replaceSpokenDigitWords(rawSpokenPlate);
  const cleaned = digitConverted.toUpperCase().replace(/[^A-Z0-9]/g, "");

  const rtoRegex = /^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/;
  const match = cleaned.match(rtoRegex);

  if (match) {
    const stateCode = match[1];
    const districtCode = match[2].padStart(2, "0");
    const seriesCode = match[3];
    const serialNumber = match[4].padStart(4, "0");

    return {
      normalizedPlate: `${stateCode}${districtCode}${seriesCode}${serialNumber}`,
      displayPlate: `${stateCode}-${districtCode}-${seriesCode}-${serialNumber}`,
      shortCode: serialNumber,
      isFullRtoPlate: true
    };
  }

  const compactRtoRegex = /^([A-Z]{2})(\d{1,2})(\d{4})$/;
  const compactMatch = cleaned.match(compactRtoRegex);

  if (compactMatch) {
    const stateCode = compactMatch[1];
    const districtCode = compactMatch[2].padStart(2, "0");
    const serialNumber = compactMatch[3];

    return {
      normalizedPlate: `${stateCode}${districtCode}${serialNumber}`,
      displayPlate: `${stateCode}-${districtCode}-${serialNumber}`,
      shortCode: serialNumber,
      isFullRtoPlate: true
    };
  }

  const trailingDigitsMatch = cleaned.match(/(\d{3,4})$/);
  if (trailingDigitsMatch) {
    const shortCode = trailingDigitsMatch[1].padStart(4, "0");
    return {
      normalizedPlate: `SHORT${shortCode}`,
      displayPlate: `BAY-${shortCode}`,
      shortCode,
      isFullRtoPlate: false
    };
  }

  const fallbackCode = cleaned.slice(-4).padStart(4, "0");
  return {
    normalizedPlate: cleaned || "UNKNOWN0000",
    displayPlate: cleaned || "UNKNOWN-BAY",
    shortCode: fallbackCode,
    isFullRtoPlate: false
  };
}

export function normalizeIndianPhoneE164(
  rawSpokenPhone: string | null | undefined
): {
  e164: string;
  display: string;
  spokenReadbackChunks: string;
} | null {
  if (!rawSpokenPhone) return null;

  const digitConverted = replaceSpokenDigitWords(rawSpokenPhone);
  const digitsOnly = digitConverted.replace(/\D/g, "");

  let tenDigits = digitsOnly;
  if (digitsOnly.length === 12 && digitsOnly.startsWith("91")) {
    tenDigits = digitsOnly.slice(2);
  } else if (digitsOnly.length === 11 && digitsOnly.startsWith("0")) {
    tenDigits = digitsOnly.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    return null;
  }

  const firstFive = tenDigits.slice(0, 5);
  const secondFive = tenDigits.slice(5, 10);

  return {
    e164: `+91${tenDigits}`,
    display: `+91 ${firstFive}-${secondFive}`,
    spokenReadbackChunks: `${firstFive.split("").join(" ")} ... ${secondFive
      .split("")
      .join(" ")}`
  };
}