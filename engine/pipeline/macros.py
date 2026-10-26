import re
from typing import Optional, Dict

# Common verbal prefix cues people use before triggering a snippet
TRIGGER_PREFIXES = re.compile(
    r'^(?:insert|send|type|drop|use|paste|my|our)\s+',
    re.IGNORECASE
)

def check_standalone_macro(text: str, snippets: Optional[Dict[str, str]]) -> Optional[str]:
    """
    Stage 4 (Path A): Standalone Shortcut Bypass (<1ms)
    If the user's entire spoken utterance is a snippet trigger (e.g. "office address" or "insert calendly link"),
    bypasses the LLM completely and returns the exact pre-saved template.
    
    Total Latency: Sub-30ms instant injection with zero LLM cost!
    """
    if not text or not snippets:
        return None

    # Strip punctuation and normalize
    normalized = re.sub(r'^[^\w]+|[^\w]+$', '', text.strip().lower())
    # Strip optional verbal prefix (e.g. "insert office address" -> "office address")
    clean_cue = TRIGGER_PREFIXES.sub('', normalized).strip()

    for trigger, expansion in snippets.items():
        if not trigger or not expansion:
            continue
        norm_trigger = trigger.strip().lower()
        if clean_cue == norm_trigger or normalized == norm_trigger:
            return expansion.strip()

    return None

def expand_macros(text: str, snippets: Optional[Dict[str, str]]) -> str:
    """
    Stage 4 (Path B): In-Line Contextual Replacement (<1ms)
    Runs AFTER Stage 3 LLM formatting.
    Scans the polished sentence for trigger cues and deterministically swaps them
    with the exact pre-saved block/template.
    
    CRITICAL INVARIANT:
    The LLM never touches the snippet template, preventing mangled URLs,
    broken markdown indentation, or hallucinations.
    """
    if not text or not snippets:
        return text

    expanded = text
    # Sort triggers by length descending so longer phrases match first (e.g. "office address north" before "office address")
    sorted_triggers = sorted(
        [t for t in snippets.keys() if t and t.strip()],
        key=lambda x: len(x.strip()),
        reverse=True
    )

    for trigger in sorted_triggers:
        expansion = snippets.get(trigger)
        if not expansion:
            continue
        # Case-insensitive word boundary replacement
        pattern = re.compile(r'\b' + re.escape(trigger.strip()) + r'\b', re.IGNORECASE)
        expanded = pattern.sub(expansion.strip(), expanded)

    return expanded
