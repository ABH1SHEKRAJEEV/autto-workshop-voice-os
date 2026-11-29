"""Latin Hinglish to the Devanagari that the Piper Hindi voice reads correctly.

Piper's Hindi voices are monolingual: they phonemise Devanagari with espeak-ng's
Hindi rules. Any Latin word left in the text is therefore pronounced as English,
which is exactly what made the previous engine sound American ("kam hua" came out
"kem hua"). So this file maps both the Hindi vocabulary and the English shop
vocabulary into Devanagari approximations, written the way a Hindi speaker says
them: WhatsApp becomes "व्हाट्सऐप", not "वॉट्सऐप".

Deterministic lookup, no model. Unknown words are left untouched.

Voice attribution: rhasspy/piper-voices hi_IN pratham and priyamvada (medium),
weights CC BY-NC-SA 4.0, demo and research use only.
"""

from __future__ import annotations

import re

# Shop vocabulary that a Hindi speaker pronounces in Hindi, even though the word
# is English. Values are the way it should sound, not a spelling.
ENGLISH_AS_DEVANAGARI = {
    "whatsapp": "व्हाट्सऐप",
    "upi": "यूपीआई",
    "bay": "बे",
    "rs": "रुपये",
    "gst": "जीएसटी",
    "hsn": "एचएसएन",
    "otp": "ओटीपी",
    "qr": "क्यूआर",
    "total": "टोटल",
    "number": "नंबर",
    "check": "चेक",
    "report": "रिपोर्ट",
    "warning": "वॉर्निंग",
    "service": "सर्विस",
    "live": "लाइव",
    "successful": "सक्सेसफुल",
    "payment": "पेमेंट",
    "parts": "पार्ट्स",
    "labour": "लेबर",
    "carburettor": "कार्बोरेटर",
    "carburetor": "कार्बोरेटर",
    "brake": "ब्रेक",
    "shoe": "शू",
    "mobil": "मोबिल",
    "oil": "ऑयल",
    "chain": "चेन",
    "sprocket": "स्प्रोकेट",
    "spark": "स्पार्क",
    "plug": "प्लग",
    "clutch": "क्लच",
    "plate": "प्लेट",
    "shocker": "शॉकर",
    "seal": "सील",
    "battery": "बैटरी",
    "tyre": "टायर",
    "tube": "ट्यूब",
    "mirror": "मिरर",
    "pulsar": "पल्सर",
    "activa": "ऐक्टिवा",
    "tvs": "टीवीएस",
    "king": "किंग",
    "splendor": "स्प्लेंडर",
    "shine": "शाइन",
    "unicorn": "यूनिकॉर्न",
    "jupiter": "जुपिटर",
    "apache": "अपाचे",
    "bullet": "बुलेट",
    "access": "एक्सेस",
    "ntorq": "एनटॉर्क",
    "raider": "रेडर",
    "platina": "प्लेटिना",
    "dio": "डियो",
}

# Romanized Hindi that appears in this app's spoken readbacks.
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
    "daala": "डाला",
    "daal": "डाल",
    "banaya": "बनाया",
    "khola": "खोला",
    "hata": "हटा",
    "hatao": "हटाओ",
    "sudhaar": "सुधार",
    "samajh": "समझ",
    "nahi": "नहीं",
    "nahin": "नहीं",
    "aaya": "आया",
    "aayega": "आएगा",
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
    "kam": "कम",
    "ho": "हो",
    "hua": "हुआ",
    "hui": "हुई",
    "wala": "वाला",
    "wali": "वाली",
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
    "liye": "लिए",
    "jaldi": "जल्दी",
    "dhire": "धीरे",
    "batao": "बताओ",
}

TOKEN_PATTERN = re.compile(r"\s+|[A-Za-z]+|\d+|[^\sA-Za-z\d]+")


def _space_four_digit_codes(match: re.Match[str]) -> str:
    """A bay code is spoken digit by digit, never as a number."""
    return " ".join(match.group(0))


def normalize_for_piper(text: str) -> str:
    """Return the sentence in Devanagari, ready for the Hindi Piper voice."""
    cleaned = text.replace("(", " ").replace(")", " ").strip()
    if not cleaned:
        return ""

    spaced = re.sub(r"\b\d{4}\b", _space_four_digit_codes, cleaned)

    out: list[str] = []
    for token in TOKEN_PATTERN.findall(spaced):
        if token.isalpha():
            lower = token.lower()
            if lower in ENGLISH_AS_DEVANAGARI:
                out.append(ENGLISH_AS_DEVANAGARI[lower])
            elif lower in HINDI_WORDS:
                out.append(HINDI_WORDS[lower])
            else:
                # Unknown Latin word: leave it. espeak will read it as English,
                # which is correct for a name this file has not met yet.
                out.append(token)
        else:
            out.append(token)

    spoken = "".join(out)
    spoken = re.sub(r"\s+", " ", spoken).strip()
    return spoken
