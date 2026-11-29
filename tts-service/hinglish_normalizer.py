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
    "duke": "ड्यूक",
    "honda": "होंडा",
    "hero": "हीरो",
    "bajaj": "बजाज",
    "yamaha": "यामाहा",
    "suzuki": "सुज़ुकी",
    "enfield": "एनफील्ड",
    "royal": "रॉयल",
    "mahindra": "महिंद्रा",
    "tata": "टाटा",
    "maruti": "मारुति",
    "hyundai": "ह्युंदाई",
    "ather": "एथर",
    "revolt": "रिवोल्ट",
    "ola": "ओला",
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
    # Shop and diagnostic English, spoken the way a mechanic says it. These are
    # the words that actually appear in readbacks; the generic fallback turns
    # "heavy" into "हेअव्य" and "assembly" into "अस्सेम्ब्लय", which is not
    # understandable even though it is Devanagari.
    # Words found by sweeping every readback the app can actually produce.
    "item": "आइटम", "items": "आइटम्स", "jud": "जुड़", "silencer": "साइलेंसर",
    "welding": "वेल्डिंग", "bajaye": "बजाये", "drive": "ड्राइव", "free": "फ्री",
    "maintenance": "मेंटेनेंस", "ah": "ए एच", "alignment": "अलाइनमेंट", "bendix": "बेंडिक्स",
    "bosch": "बॉश", "puncture": "पंचर", "save": "सेव", "tubeless": "टूबलेस",
    "way": "वे", "wheel": "व्हील", "pe": "पे", "aaj": "आज", "warnings": "वॉर्निंग्स",
    # Common words the generic transliterator got wrong on the ear test.
    "aakhri": "आख़िरी", "akhri": "आख़िरी", "aakhiri": "आख़िरी", "naya": "नया",
    "nayi": "नयी", "naye": "नये", "plus": "प्लस", "shop": "शॉप",
    "bolen": "बोलें", "bolein": "बोलें", "meera": "मीरा", "raju": "राजू", "salim": "सलीम", "thomas": "थॉमस",
    "nair": "नायर", "coupler": "कपलर",
    "tighten": "टाइटन", "overhaul": "ओवरहॉल", "grease": "ग्रीस", "wash": "वॉश",
    "advisory": "एडवाइजरी", "alert": "अलर्ट", "agli": "अगली", "air": "एयर",
    "and": "एंड", "assembly": "असेंबली", "auto": "ऑटो", "balance": "बैलेंस",
    "billed": "बिल्ड", "cable": "केबल", "card": "कार्ड", "clean": "क्लीन",
    "cold": "कोल्ड", "completed": "कम्प्लीटेड", "consumable": "कंज्यूमेबल",
    "customer": "कस्टमर", "diagnostic": "डायग्नोस्टिक", "digital": "डिजिटल",
    "dispatched": "डिस्पैच्ड", "done": "डन", "during": "ड्यूरिंग",
    "element": "एलिमेंट", "engine": "इंजन", "filter": "फिल्टर",
    "findings": "फाइंडिंग्स", "foam": "फोम", "for": "फॉर", "fork": "फोर्क",
    "friction": "फ्रिक्शन", "front": "फ्रंट", "garage": "गैराज", "gear": "गियर",
    "heavy": "हेवी", "high": "हाई", "horn": "हॉर्न", "idling": "आइडलिंग",
    "in": "इन", "incline": "इनक्लाइन", "inspect": "इंस्पेक्ट", "is": "इज़",
    "issue": "इश्यू", "job": "जॉब", "kit": "किट", "left": "लेफ्ट",
    "likh": "लिख", "logged": "लॉग्ड", "low": "लो", "misfiring": "मिसफायरिंग",
    "mixed": "मिक्स्ड", "monsoon": "मानसून", "next": "नेक्स्ट", "no": "नो",
    "now": "नाउ", "on": "ऑन", "one": "वन", "open": "ओपन", "paid": "पेड",
    "part": "पार्ट", "pay": "पे", "pending": "पेंडिंग", "pickup": "पिकअप",
    "preview": "प्रीव्यू", "prior": "प्रायर", "problem": "प्रॉब्लम", "rear": "रियर",
    "rectifier": "रेक्टिफायर", "regulator": "रेगुलेटर", "replace": "रिप्लेस",
    "replacement": "रिप्लेसमेंट", "rickshaw": "रिक्शा", "rough": "रफ",
    "sandbox": "सैंडबॉक्स", "seed": "सीड", "self": "सेल्फ", "sent": "सेंट",
    "set": "सेट", "showing": "शोइंग", "slippage": "स्लिपेज",
    "slipping": "स्लिपिंग", "soon": "सून", "squealing": "स्क्वीलिंग",
    "standard": "स्टैंडर्ड", "start": "स्टार्ट", "starter": "स्टार्टर",
    "teeth": "टीथ", "tight": "टाइट", "to": "टू", "top": "टॉप",
    "tune": "ट्यून", "two": "टू", "ultrasonic": "अल्ट्रासोनिक",
    "unpaid": "अनपेड", "up": "अप", "vehicle": "व्हीकल", "via": "वाया",
    "voltage": "वोल्टेज", "weak": "वीक", "wear": "वियर", "weeping": "वीपिंग",
    "wheeler": "व्हीलर", "with": "विथ", "work": "वर्क", "workshop": "वर्कशॉप",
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
    "khuli": "खुली",
    "khula": "खुला",
    "koi": "कोई",
    "chalu": "चालू",
    "band": "बंद",
    "nikal": "निकल",
    "milta": "मिलता",
    "milega": "मिलेगा",
    "lena": "लेना",
    "diye": "दिए",
    "liya": "लिया",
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

# Symbols are spoken, not skipped. A Hindi voice reading "&" says "ampersand",
# "#" says "hash" and "%" says "percent", which lands mid-sentence in English.
SYMBOL_WORDS = {
    "&": " and ",
    "/": " ",
    "+": " plus ",
    "%": " प्रतिशत ",
    "@": " एट ",
    "#": " नंबर ",
    "₹": " रुपये ",
    "=": " बराबर ",
    "*": " ",
    "_": " ",
    "~": " ",
    "|": " ",
}
SYMBOL_PATTERN = re.compile("|".join(re.escape(symbol) for symbol in SYMBOL_WORDS))

TOKEN_PATTERN = re.compile(r"\s+|[A-Za-z]+|\d+|[^\sA-Za-z\d]+")

# Spoken as whole words, for badges and model suffixes: 6G is "six jee".
DIGIT_WORDS = {
    "0": "ज़ीरो", "1": "वन", "2": "टू", "3": "थ्री", "4": "फोर",
    "5": "फाइव", "6": "सिक्स", "7": "सेवन", "8": "एट", "9": "नाइन",
}
LETTER_NAMES = {
    "a": "ए", "b": "बी", "c": "सी", "d": "डी", "e": "ई", "f": "एफ",
    "g": "जी", "h": "एच", "i": "आई", "j": "जे", "k": "के", "l": "एल",
    "m": "एम", "n": "एन", "o": "ओ", "p": "पी", "q": "क्यू", "r": "आर",
    "s": "एस", "t": "टी", "u": "यू", "v": "वी", "w": "डब्ल्यू",
    "x": "एक्स", "y": "वाय", "z": "ज़ेड",
}
MODEL_SUFFIX = re.compile(r"\b([1-9])\s*([A-Za-z])\b")
ORDINAL = re.compile(r"\b([1-9])(st|nd|rd|th)\b", re.IGNORECASE)
ORDINAL_WORDS = {"1": "फर्स्ट", "2": "सेकंड", "3": "थर्ड", "4": "फोर्थ", "5": "फिफ्थ"}

# Fallback for words nobody listed. A Hindi voice reading Latin letters uses
# English phonemes ("khuli" became "kyuli"), so any remaining Latin word gets a
# Hinglish spelling instead. Rough is fine; English-accented is not.
_CONSONANTS = [
    ("chh", "छ"), ("ch", "च"), ("sh", "श"), ("kh", "ख"), ("gh", "घ"),
    ("th", "थ"), ("dh", "ध"), ("bh", "भ"), ("ph", "फ"), ("jh", "झ"),
    ("ks", "क्स"), ("tr", "ट्र"), ("dr", "ड्र"), ("br", "ब्र"), ("pr", "प्र"),
    ("kr", "क्र"), ("gr", "ग्र"), ("st", "स्ट"), ("sk", "स्क"), ("sp", "स्प"),
    ("pl", "प्ल"), ("bl", "ब्ल"), ("kl", "क्ल"), ("gl", "ग्ल"), ("fl", "फ्ल"),
    ("sl", "स्ल"),
    ("b", "ब"), ("c", "क"), ("d", "द"), ("f", "फ"), ("g", "ग"),
    ("h", "ह"), ("j", "ज"), ("k", "क"), ("l", "ल"), ("m", "म"),
    ("n", "न"), ("p", "प"), ("q", "क"), ("r", "र"), ("s", "स"),
    ("t", "त"), ("v", "व"), ("w", "व"), ("x", "क्स"), ("y", "य"),
    ("z", "ज़"),
]
_VOWEL_SIGNS = [
    ("aa", "ा"), ("ee", "ी"), ("ii", "ी"), ("oo", "ू"), ("uu", "ू"),
    ("ai", "ै"), ("au", "ौ"), ("a", "ा"), ("e", "े"), ("i", "ि"),
    ("o", "ो"), ("u", "ु"),
]
_INITIAL_VOWELS = {
    "aa": "आ", "ee": "ई", "ii": "ई", "oo": "ऊ", "uu": "ऊ", "ai": "ऐ",
    "au": "औ", "a": "अ", "e": "ए", "i": "इ", "o": "ओ", "u": "उ",
}
VIRAMA = "्"


def _first_match(table: list[tuple[str, str]], word: str, pos: int) -> tuple[str, str] | None:
    for source, target in table:
        if word.startswith(source, pos):
            return source, target
    return None


def transliterate_latin(word: str) -> str:
    """Hinglish spelling for an unlisted word, so the Hindi voice reads it."""
    lower = word.lower()
    out: list[str] = []
    pos = 0
    last_was_consonant = False
    while pos < len(lower):
        consonant = _first_match(_CONSONANTS, lower, pos)
        if consonant:
            source, target = consonant
            out.append(target)
            pos += len(source)
            # Two consonants in a row join without the inherent "a".
            if len(source) == 1 and pos < len(lower) and _first_match(_CONSONANTS, lower, pos):
                out.append(VIRAMA)
            last_was_consonant = True
            continue
        vowel = _first_match(_VOWEL_SIGNS, lower, pos)
        if vowel:
            source, target = vowel
            out.append(target if last_was_consonant else _INITIAL_VOWELS[source])
            pos += len(source)
            last_was_consonant = False
            continue
        out.append(lower[pos])
        pos += 1
        last_was_consonant = False
    return "".join(out)


def _speak_model_suffix(match: re.Match[str]) -> str:
    return f" {DIGIT_WORDS[match.group(1)]} {LETTER_NAMES[match.group(2).lower()]} "


def _speak_ordinal(match: re.Match[str]) -> str:
    return f" {ORDINAL_WORDS.get(match.group(1), match.group(0))} "


def _space_four_digit_codes(match: re.Match[str]) -> str:
    """A bay code is spoken digit by digit, never as a number."""
    return " ".join(match.group(0))


def normalize_for_piper(text: str) -> str:
    """Return the sentence in Devanagari, ready for the Hindi Piper voice."""
    cleaned = SYMBOL_PATTERN.sub(
        lambda match: SYMBOL_WORDS[match.group(0)], text
    ).strip()
    if not cleaned:
        return ""

    spaced = re.sub(r"\b\d{4}\b", _space_four_digit_codes, cleaned)
    spaced = MODEL_SUFFIX.sub(_speak_model_suffix, spaced)
    spaced = ORDINAL.sub(_speak_ordinal, spaced)

    out: list[str] = []
    for token in TOKEN_PATTERN.findall(spaced):
        # Devanagari is alpha too, and must pass through untouched.
        if token.isascii() and token.isalpha():
            lower = token.lower()
            if lower in ENGLISH_AS_DEVANAGARI:
                out.append(ENGLISH_AS_DEVANAGARI[lower])
            elif lower in HINDI_WORDS:
                out.append(HINDI_WORDS[lower])
            elif len(lower) == 1 and lower in LETTER_NAMES:
                # A plate or a badge letter is a name, not a word: "ke", not "ka".
                out.append(LETTER_NAMES[lower])
            elif len(lower) <= 4 and (
                token.isupper() or not any(vowel in lower for vowel in "aeiou")
            ):
                # KTM, ABS, NGK, ABC: initials are spelled out, never guessed.
                out.append(" ".join(LETTER_NAMES[ch] for ch in lower))
            else:
                # Unlisted: Hinglish spelling keeps the Hindi voice in Hindi.
                out.append(transliterate_latin(token))
        else:
            out.append(token)

    spoken = "".join(out)
    spoken = re.sub(r"\s+", " ", spoken).strip().replace(" .", ".")
    return spoken
