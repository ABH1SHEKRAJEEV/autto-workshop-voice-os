"""Latin Hinglish to the code-mixed Devanagari that indus-pocket-tts was trained on.

This is deliberately a lookup, not a language model. The app only ever speaks a
fixed set of readback templates, so a small dictionary covers all of them and
fails safe: any word this file does not know is left exactly as written, which is
the correct behaviour for English part names ("brake shoe", "chain sprocket").

Attribution: the voice these strings are spoken with is
Indus-Labs/indus-pocket-tts (CC-BY-4.0 weights), a derivative of Kyutai Pocket
TTS, used under its prohibited-use terms.
"""

from __future__ import annotations

import re

# Words the model should say in English. Technical part names and brands stay in
# English because a Hinglish mechanic says them in English too.
ENGLISH_TERMS = {
    "whatsapp",
    "upi",
    "bay",
    "pulsar",
    "activa",
    "tvs",
    "king",
    "pulsar",
    "splendor",
    "shine",
    "unicorn",
    "jupiter",
    "apache",
    "bullet",
    "dio",
    "access",
    "ntorq",
    "raider",
    "platina",
    "rs",
    "gst",
    "hsn",
    "carburettor",
    "carburetor",
    "brake",
    "shoe",
    "mobil",
    "oil",
    "chain",
    "sprocket",
    "spark",
    "plug",
    "clutch",
    "plate",
    "shocker",
    "seal",
    "battery",
    "tyre",
    "tube",
    "mirror",
    "service",
    "total",
    "number",
    "check",
    "live",
    "report",
    "warning",
    "labour",
    "parts",
    "otp",
    "qr",
    "payment",
    "successful",
}

# Romanized Hindi words that appear in this app's spoken readbacks.
HINDI_WORDS = {
    "gaadi": "गाड़ी",
    "gadi": "गाड़ी",
    "rupaye": "रुपये",
    "rupaya": "रुपया",
    "udhaar": "उधार",
    "udhar": "उधार",
    "baaki": "बाकी",
    "baki": "बाकी",
    "kul": "कुल",
    "pichli": "पिछली",
    "pichla": "पिछला",
    "baar": "बार",
    "badla": "बदला",
    "badalna": "बदलना",
    "tha": "था",
    "thi": "थी",
    "aur": "और",
    "mein": "में",
    "par": "पर",
    "bhej": "भेज",
    "diya": "दिया",
    "hata": "हटा",
    "hatao": "हटाओ",
    "sudhaar": "सुधार",
    "samajh": "समझ",
    "nahi": "नहीं",
    "nahin": "नहीं",
    "aaya": "आया",
    "dobara": "दोबारा",
    "bolein": "बोलें",
    "jama": "जमा",
    "poora": "पूरा",
    "purana": "पुराना",
    "purani": "पुरानी",
    "likhi": "लिखी",
    "kitna": "कितना",
    "lagana": "लगाना",
    "khul": "खुल",
    "gaya": "गया",
    "gayi": "गई",
    "kaam": "काम",
    "hua": "हुआ",
    "ab": "अब",
    "bill": "बिल",
    "khate": "खाते",
    "khata": "खाता",
    "mila": "मिला",
    "theek": "ठीक",
    "thik": "ठीक",
    "kar": "कर",
    "karo": "करो",
    "kiya": "किया",
    "hai": "है",
    "hain": "हैं",
    "ko": "को",
    "ka": "का",
    "ki": "की",
    "ke": "के",
    "se": "से",
    "chahiye": "चाहिए",
    "dena": "देना",
    "karna": "करना",
    "ke": "के",
    "liye": "लिए",
}

TOKEN_PATTERN = re.compile(r"\s+|[A-Za-z]+|\d+|[^\sA-Za-z\d]+")


def _format_plate(match: re.Match[str]) -> str:
    """A bay code is spoken digit by digit, never as a number."""
    return " ".join(match.group(0))


def normalize_for_indus(text: str) -> str:
    """Return the same sentence with Hindi words in Devanagari.

    Digits are left alone except four-digit codes, which are spaced so the model
    reads "4 8 2 1" instead of four thousand eight hundred twenty one. Numbers
    with three or more digits that carry a comma (money) are also left alone,
    because the model's own normalizer turns them into Hindi words.
    """
    cleaned = text.replace("(", " ").replace(")", " ").strip()
    if not cleaned:
        return ""

    spaced = re.sub(r"\b\d{4}\b", _format_plate, cleaned)

    out: list[str] = []
    for token in TOKEN_PATTERN.findall(spaced):
        lower = token.lower()
        if token.isalpha():
            if lower in ENGLISH_TERMS:
                out.append(token)
            elif lower in HINDI_WORDS:
                out.append(HINDI_WORDS[lower])
            else:
                # Unknown Latin word: keep it, the model handles English.
                out.append(token)
        else:
            out.append(token)

    spoken = "".join(out)
    spoken = re.sub(r"\s+", " ", spoken).strip()
    return spoken
