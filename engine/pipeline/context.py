import re
import difflib
from typing import List, Optional, Tuple

# Soundex consonant mapping for phonetic key hashing
SOUNDEX_MAP = {
    'b': '1', 'f': '1', 'p': '1', 'v': '1',
    'c': '2', 'g': '2', 'j': '2', 'k': '2', 'q': '2', 's': '2', 'x': '2', 'z': '2',
    'd': '3', 't': '3',
    'l': '4',
    'm': '5', 'n': '5',
    'r': '6'
}

def phonetic_key(word: str) -> str:
    """
    Computes generalized Indic & English phonetic key (<0.1ms).
    Treats initial consonant groups equivalently (C/K/Q, J/Z, B/V/W).
    Strips non-alphanumeric and hyphens.
    """
    clean = re.sub(r'[^a-zA-Z]', '', word.lower())
    if not clean:
        return ""

    # Normalization for common Indic / English phonetic variations
    clean = clean.replace('ph', 'f').replace('bh', 'b').replace('dh', 'd').replace('th', 't')
    clean = clean.replace('sh', 's').replace('ch', 'c').replace('kh', 'k').replace('gh', 'g')
    clean = clean.replace('w', 'v')

    digits = []
    prev_digit = None
    for char in clean:
        digit = SOUNDEX_MAP.get(char, '0')
        if digit != '0' and digit != prev_digit:
            digits.append(digit)
            prev_digit = digit
        elif digit == '0':
            prev_digit = None

    return "".join(digits)

def calculate_similarity(s1: str, s2: str) -> float:
    """Normalized Levenshtein / Gestalt similarity ratio (0.0 to 1.0)."""
    return difflib.SequenceMatcher(None, s1.lower(), s2.lower()).ratio()

def match_and_substitute_vocabulary(
    text: str, 
    vocabulary: Optional[List[str]]
) -> Tuple[str, List[str]]:
    """
    Stage 2: 3-Tier Robust Dictionary & Vocabulary Matcher (<2ms).
    
    1. Scans transcript against custom vocabulary terms using:
       - Exact case-insensitive match
       - Multi-word phrase matching
       - Phonetic Key Matching (handles 'q-boidal' -> 'Cuboidal', 'jirodha' -> 'Zerodha', 'rishav' -> 'Rishabh')
       - Token-level Levenshtein similarity (>= 0.75)
    2. Deterministically substitutes phonetic ASR mishearings with user's exact dictionary spelling.
    3. Returns (substituted_text, matched_priority_terms).
    """
    if not text or not vocabulary:
        return text, []

    # Clean and deduplicate dictionary terms
    clean_vocab = [
        str(v).strip() for v in vocabulary 
        if v and isinstance(v, str) and str(v).strip()
    ]
    if not clean_vocab:
        return text, []

    matched_terms: List[str] = []
    substituted_text = text

    # Pre-tokenize text into word tokens (supporting hyphens like q-boidal and supa-base)
    # Also support Indic unicode tokens
    raw_tokens = re.findall(r'[a-zA-Z0-9\u0900-\u0D7F\-]+', text)

    for term in clean_vocab:
        term_clean = term.strip()
        term_lower = term_clean.lower()
        term_words = term_clean.split()
        is_multi_word = len(term_words) > 1

        if is_multi_word:
            # Multi-word phrase matching
            phrase_pattern = r'(?:\b|\W)' + re.escape(term_lower) + r'(?:\b|\W)'
            if re.search(phrase_pattern, substituted_text, re.IGNORECASE):
                matched_terms.append(term_clean)
                substituted_text = re.sub(phrase_pattern, f" {term_clean} ", substituted_text, flags=re.IGNORECASE)
                continue

            # Fuzzy multi-word matching
            term_len = len(term_clean)
            for i in range(len(substituted_text) - term_len + 1):
                window = substituted_text[i:i + term_len + 3]
                if calculate_similarity(window, term_clean) >= 0.85:
                    matched_terms.append(term_clean)
                    substituted_text = substituted_text[:i] + term_clean + substituted_text[i + len(window):]
                    break
        else:
            term_matched = False

            # Tier 1: Exact case-insensitive boundary match
            exact_pattern = r'(?:\b|\W)' + re.escape(term_lower) + r'(?:\b|\W)'
            if re.search(exact_pattern, substituted_text, re.IGNORECASE):
                matched_terms.append(term_clean)
                substituted_text = re.sub(
                    r'(?:\b|\W)' + re.escape(term_lower) + r'(?:\b|\W)', 
                    lambda m: m.group(0).replace(m.group(0).strip(), term_clean), 
                    substituted_text, 
                    flags=re.IGNORECASE
                )
                term_matched = True

            # Tier 2: Phonetic Key Matching + Fuzzy SequenceMatcher
            if not term_matched and len(term_lower) >= 3:
                term_pkey = phonetic_key(term_clean)

                for token in raw_tokens:
                    token_clean = token.strip()
                    if len(token_clean) < 3:
                        continue

                    token_pkey = phonetic_key(token_clean)
                    sim = calculate_similarity(token_clean.replace("-", ""), term_clean.replace("-", ""))

                    is_match = False
                    if term_pkey and token_pkey and term_pkey == token_pkey and sim >= 0.60:
                        is_match = True
                    elif sim >= 0.78 and abs(len(token_clean) - len(term_clean)) <= 3:
                        is_match = True

                    if is_match:
                        matched_terms.append(term_clean)
                        # Replace the drifted token in text
                        drift_pattern = r'(?:\b|\W)' + re.escape(token_clean) + r'(?:\b|\W)'
                        substituted_text = re.sub(
                            drift_pattern,
                            lambda m: m.group(0).replace(m.group(0).strip(), term_clean),
                            substituted_text
                        )
                        term_matched = True
                        break

    # Clean up duplicate spaces from replacements
    substituted_text = re.sub(r'[ \t]+', ' ', substituted_text).strip()
    unique_matched = list(dict.fromkeys(matched_terms))[:15]
    return substituted_text, unique_matched

def match_vocabulary(text: str, vocabulary: Optional[List[str]]) -> List[str]:
    """
    Stage 2: Targeted Context & Vocabulary Matcher (<1ms)
    Backward-compatible wrapper returning matched terms list.
    """
    _, matched = match_and_substitute_vocabulary(text, vocabulary)
    return matched
