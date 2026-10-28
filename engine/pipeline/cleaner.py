import re
from typing import List

# Common English & Indic vocal fillers and hesitation sounds
# Word-boundary patterns to avoid stripping sub-words (e.g. 'summer', 'hammer', 'era')
FILLER_PATTERNS: List[re.Pattern] = [
    # Vocal hesitations & acoustic sounds (um, uh, er, ah, hmm, mm-hmm)
    re.compile(r'\b(?:u+m+h*|u+h+|e+r+h*|a+h+|h+m+|m+m+h*)\b', re.IGNORECASE),
    
    # Conversational turn-initial padding (isolated with comma or pause)
    re.compile(r'(?:^|(?<=[.,!?]))\s*(?:yeah|yea|yep|yup|haan|hanji)\s*[,]?\s*', re.IGNORECASE),
    
    # Indic conversational crutches at clause boundaries
    re.compile(r'\b(?:matlab|yaani|yani)\b(?=\s*[,.]|\s+[a-z])', re.IGNORECASE),
]

# Stutter / duplicate consecutive identical words (e.g. "I I", "the the", "ki ki", "word, word")
STUTTER_PATTERN = re.compile(r'\b([a-zA-Z\u0900-\u0D7F]+)[\s,]+\1\b', re.IGNORECASE)

# Multiple spaces or awkward punctuation cleanup
MULTI_SPACE_PATTERN = re.compile(r'[ \t]+')
ORPHAN_COMMA_PATTERN = re.compile(r'\s*,\s*,+')

def clean_disfluencies(raw_text: str) -> str:
    """
    Stage 1: Deterministic Disfluency Cleaner (<2ms)
    Strips raw vocal fillers, hesitation sounds, and stuttered duplicate words
    before text hits the LLM.

    CRITICAL INVARIANT:
    Does NOT discard semantic entities or nouns (e.g. 'draft', 'invoice', 'meeting').
    Syntactic self-corrections are preserved cleanly for Stage 3 resolution.
    """
    if not raw_text or not raw_text.strip():
        return ""

    cleaned = raw_text.strip()

    # 1. Strip vocal fillers
    for pattern in FILLER_PATTERNS:
        cleaned = pattern.sub('', cleaned)

    # 2. Deduplicate stutters (run twice for triple repetitions like "I I I" or "ki, ki")
    cleaned = STUTTER_PATTERN.sub(r'\1', cleaned)
    cleaned = STUTTER_PATTERN.sub(r'\1', cleaned)

    # 3. Clean orphan punctuation and collapsed spaces
    cleaned = ORPHAN_COMMA_PATTERN.sub(',', cleaned)
    cleaned = MULTI_SPACE_PATTERN.sub(' ', cleaned).strip()

    # Clean leading commas or dangling punctuation
    cleaned = re.sub(r'^[,\s]+|[,\s]+$', '', cleaned)

    return cleaned if cleaned else raw_text.strip()
