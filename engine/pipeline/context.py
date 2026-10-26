import re
from typing import List, Optional

def match_vocabulary(text: str, vocabulary: Optional[List[str]]) -> List[str]:
    """
    Stage 2: Targeted Context & Vocabulary Matcher (<1ms)
    Scans cleaned transcript against user's custom dictionary terms.
    
    Returns ONLY the terms that are actually mentioned in the speech,
    preserving their official capitalization and spelling.
    
    Prevents prompt token bloat: If a user has 100 dictionary words but says
    "Kal milte hain", ZERO dictionary tokens are sent to the LLM.
    """
    if not text or not vocabulary:
        return []

    matched = []
    text_lower = f" {text.lower()} "

    for term in vocabulary:
        if not term or not isinstance(term, str):
            continue
        clean_term = term.strip()
        if not clean_term:
            continue

        # Check for word-boundary presence in lowercased transcript
        pattern = r'(?:\b|\W)' + re.escape(clean_term.lower()) + r'(?:\b|\W)'
        if re.search(pattern, text_lower):
            matched.append(clean_term)

    # Return deduplicated matched terms (max 10 to protect context budget)
    return list(dict.fromkeys(matched))[:10]
