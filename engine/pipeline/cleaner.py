import re
from typing import List

# Common English & Indic vocal fillers and hesitation sounds
# Word-boundary patterns to avoid stripping sub-words (e.g. 'summer', 'hammer', 'era')
FILLER_PATTERNS: List[re.Pattern] = [
    re.compile(r'\b(?:u+m+h*|u+h+|e+r+h*|a+h+|h+m+)\b', re.IGNORECASE),
    re.compile(r'\b(?:yeah|yeh|yup)\b(?=\s*[,.]|\s+(?:yeah|um|uh|so|like|you know))', re.IGNORECASE),
    re.compile(r'\b(?:matlab|yaani|yani)\b(?=\s*[,.]|\s+[a-z\u0900-\u0D7F])', re.IGNORECASE),
]

# Stutter / duplicate consecutive identical words (e.g. "I I", "the the", "ki ki", "like, like")
# Supports optional commas/spaces between stutters
STUTTER_PATTERN = re.compile(r'\b([a-zA-Z\u0900-\u0D7F]+)[\s,]+\1\b', re.IGNORECASE)

# Repeated 'like' fillers: "like, like", or ", like,"
REPEATED_LIKE_PATTERN = re.compile(r'\b(?:like[\s,]+)+like\b', re.IGNORECASE)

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

    # 2. Collapse repeated "like like" into single "like"
    cleaned = REPEATED_LIKE_PATTERN.sub('like', cleaned)

    # 3. Deduplicate stutters (run 3 times for triple repetitions like "I I I" or "like, like, like")
    cleaned = STUTTER_PATTERN.sub(r'\1', cleaned)
    cleaned = STUTTER_PATTERN.sub(r'\1', cleaned)
    cleaned = STUTTER_PATTERN.sub(r'\1', cleaned)

    # 4. Clean orphan punctuation and collapsed spaces
    cleaned = ORPHAN_COMMA_PATTERN.sub(',', cleaned)
    cleaned = MULTI_SPACE_PATTERN.sub(' ', cleaned).strip()

    # Clean leading commas or dangling punctuation
    cleaned = re.sub(r'^[,\s]+|[,\s]+$', '', cleaned)

    return cleaned if cleaned else raw_text.strip()
