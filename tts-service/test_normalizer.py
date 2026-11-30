"""Guards the one rule that keeps the Hindi voice Hindi: no Latin letters out.

A Latin letter reaching Piper's Hindi voice is read with English phonemes, which
is how "Honda" became "handh" and "khuli" became "kyuli". Every string below is a
readback the app actually produces. Run directly with python3 test_normalizer.py
and from the Dockerfile, so a dictionary regression fails the image build.
"""

from __future__ import annotations

import re

from hinglish_normalizer import normalize_for_piper

LATIN = re.compile(r"[A-Za-z]")

CORPUS = [
    "Gaadi 1904 Honda Activa 6G bay mein khuli hai. Koi purana udhaar baaki nahi hai.",
    "Bay 4821 ke liye carburettor ultrasonic clean 180 rupaye jama. Total ab 1240 rupaye.",
    "Bill bhej diya. 600 rupaye mila, 610 rupaye udhaar likha. Shop khata 960 rupaye.",
    "Aakhri item hata diya. Naya total 1210 rupaye hai.",
    "Samajh nahi aaya, gaadi number aur kaam dobara bolen.",
    "KL-07-CD-4821 Honda Activa 6G, TVS King, Hero Splendor Plus, KTM Duke 390, Royal Enfield.",
    "Suzuki Access 125, Bajaj Pulsar, Yamaha FZ, Ather 450X, Ola S1.",
    "GST 189.15, HSN 9987, UPI, WhatsApp, OTP, QR, ABS.",
    "Payment successful, report WhatsApp par bhej diya.",
    "Udhaar 610 rupaye, UPI se jama karna hai.",
    "Total 1240 rupaye, khaata 960, GST 189.15.",
    "Aakhri item hata diya. Naya total 1210 rupaye hai.",
    "Maintenance-Free Battery (4Ah / 5Ah), Drive Chain and Wheel Alignment, Tubeless Tyre Puncture, Bosch Bendix.",
    "Gaadi 4821 customer Meera Nair, Salim Thomas, Raju.",
    "Battery ABC NGK ABS KTM, 12V, 4Ah.",
    "AutoCraft Garage & Service, 100% paid, Rs 1240 + GST, #4821, @shop.",
    "Pichli baar problem thi: Heavy clutch slippage in 3rd and 4th gear. Kaam hua: "
    "Clutch Friction Plate Assembly (Rs 680). Warning likhi thi: Chain sprocket kit "
    "teeth showing wear - replace on next service.",
]

EXPECTED = {
    "होंडा": "Honda must never reach the voice as Latin",
    "ऐक्टिवा": "Activa is listed, so it uses the shop spelling",
    "सिक्स जी": "6G is a model badge, spoken as a word and a letter",
    "खुली": "unlisted Roman Hindi must still be transliterated",
    "कोई": "function words belong in the dictionary",
    "हेवी": "a technical word must be a word, not a letter-by-letter guess",
    "स्लिपेज": "slippage is a shop word, never the letter-by-letter guess",
    "थर्ड": "3rd is an ordinal, not a badge",
    "असेंबली": "assembly appears in every clutch job",
    "आइटम": "item was read as iteem before it was listed",
    "टूबलेस": "tubeless must not double the opening stop",
    "ए बी सी": "a short uppercase token is initials, never a guessed word",
    "आख़िरी": "generic transliteration said आखरि",
    "नया": "generic transliteration said नाया",
    "प्लस": "generic transliteration said प्लुस",
    "एंड": "& must be the word and, never ampersand",
    "प्रतिशत": "% must be spoken in Hindi, never percent",
    "एक हज़ार दो सौ चालीस": "amounts are words, not codes read digit by digit",
    "नौ सौ साठ": "khata 960 must sound like a number",
}


def main() -> None:
    for text in CORPUS:
        spoken = normalize_for_piper(text)
        assert spoken, f"empty output for: {text}"
        leftovers = LATIN.findall(spoken)
        assert not leftovers, f"Latin letters reached the voice in {spoken!r}: {leftovers}"

    joined = " ".join(normalize_for_piper(text) for text in CORPUS)
    for needle, why in EXPECTED.items():
        assert needle in joined, f"{needle!r} missing: {why}"

    # Normalising twice must change nothing, or cached clips and live clips drift.
    for text in CORPUS:
        once = normalize_for_piper(text)
        assert normalize_for_piper(once) == once, f"not idempotent: {once!r}"

    print(f"=== ALL {len(CORPUS) * 3} NORMALIZER CHECKS PASSED ===")


if __name__ == "__main__":
    main()
