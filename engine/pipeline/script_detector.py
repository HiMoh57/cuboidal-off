import re
from typing import Dict, Optional, Tuple

# Comprehensive Unicode Block Ranges for all 22 Official Scheduled Indian Languages + English
# Derived from Unicode 15.0 specifications
UNICODE_SCRIPT_RANGES = {
    # 1. Tamil (ta)
    "tamil": re.compile(r'[\u0B80-\u0BFF]'),
    
    # 2. Telugu (te)
    "telugu": re.compile(r'[\u0C00-\u0C7F]'),
    
    # 3. Bengali & Assamese (bn, as, mni-Bengali)
    # Assamese specifically uses \u09F0 (Ra) and \u09F1 (Wa) in this block
    "bengali_assamese": re.compile(r'[\u0980-\u09FF]'),
    
    # 4. Gujarati (gu)
    "gujarati": re.compile(r'[\u0A80-\u0AFF]'),
    
    # 5. Kannada (kn)
    "kannada": re.compile(r'[\u0C80-\u0CFF]'),
    
    # 6. Malayalam (ml)
    "malayalam": re.compile(r'[\u0D00-\u0D7F]'),
    
    # 7. Gurmukhi / Punjabi (pa)
    "gurmukhi": re.compile(r'[\u0A00-\u0A7F]'),
    
    # 8. Odia / Oriya (od, or)
    "odia": re.compile(r'[\u0B00-\u0B7F]'),
    
    # 9. Perso-Arabic (ur, ks, sd-Arabic)
    # Covers Urdu, Kashmiri, and Arabic-script Sindhi
    "perso_arabic": re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]'),
    
    # 10. Ol Chiki / Santali (sat)
    "ol_chiki": re.compile(r'[\u1C50-\u1C7F]'),
    
    # 11. Meetei Mayek / Manipuri (mni)
    "meetei_mayek": re.compile(r'[\uABC0-\uABFF\uAAE0-\uAAFF]'),
    
    # 12. Devanagari (hi, mr, ne, kok, brx, doi, mai, sa, sd-Devanagari)
    "devanagari": re.compile(r'[\u0900-\u097F\uA8E0-\uA8FF]'),
    
    # 13. Latin / English (en, code-mixed Hinglish)
    "latin": re.compile(r'[a-zA-Z]'),
}

# Languages that use Devanagari script but are NOT Hindi
# For these, native Devanagari script must be strictly preserved
NON_HINDI_DEVANAGARI_LANGS = {
    "mr-in", "mr",        # Marathi
    "ne-in", "ne",        # Nepali
    "kok-in", "kok",      # Konkani
    "sa-in", "sa",        # Sanskrit
    "doi-in", "doi",      # Dogri
    "brx-in", "brx",      # Bodo
    "mai-in", "mai",      # Maithili
    "sd-in", "sd",        # Sindhi
}

REGIONAL_NATIVE_SCRIPTS = [
    "tamil", "telugu", "bengali_assamese", "gujarati", "kannada",
    "malayalam", "gurmukhi", "odia", "perso_arabic", "ol_chiki", "meetei_mayek"
]

def detect_script(text: str, language_code: Optional[str] = None) -> Tuple[str, str]:
    """
    Sub-millisecond Deterministic Unicode Script Gate.
    Analyzes character ranges of the transcript to lock the writing script.
    
    Returns:
        (primary_script_name: str, script_lock: str)
        script_lock is one of:
            - 'NATIVE': Strictly forbid any transliteration. Preserve original Indic script.
            - 'HINGLISH': Natural code-mixed formatting for Hindi-English speech.
            - 'ENGLISH': Standard English punctuation and casing.
    """
    if not text or not text.strip():
        return "empty", "ENGLISH"

    counts: Dict[str, int] = {}
    for script_name, pattern in UNICODE_SCRIPT_RANGES.items():
        matched_chars = pattern.findall(text)
        if matched_chars:
            counts[script_name] = len(matched_chars)

    lang = (language_code or "").strip().lower()

    # Rule 1: Regional Non-Devanagari Indic Scripts -> Absolute NATIVE Lock
    for reg_script in REGIONAL_NATIVE_SCRIPTS:
        if counts.get(reg_script, 0) > 0:
            return reg_script, "NATIVE"

    # Rule 2: Devanagari Script Handling
    if counts.get("devanagari", 0) > 0:
        # Non-Hindi Devanagari languages (Marathi, Nepali, Konkani, Sanskrit, etc.)
        if lang in NON_HINDI_DEVANAGARI_LANGS:
            return "devanagari", "NATIVE"

        # Hindi speech (both pure Devanagari and code-mixed) routes to Hinglish
        return "devanagari", "HINGLISH"

    # Rule 3: Pure Latin / English
    if counts.get("latin", 0) > 0:
        if lang in {"hi-in", "hi"}:
            return "latin", "HINGLISH"
        return "latin", "ENGLISH"

    return "unknown", "ENGLISH"
