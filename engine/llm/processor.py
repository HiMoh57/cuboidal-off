import json
import re
from typing import Optional, List
from groq import AsyncGroq
from engine.config import settings
from engine.speech.sarvam import translate_text, resolve_language_code, LANGUAGE_CODE_MAP
from engine.pipeline.script_detector import detect_script

PRIMARY_MODEL = "qwen/qwen3.8-27b"
FALLBACK_MODEL = "openai/gpt-oss-20b"

# 1. Native Indic Script Prompt (For 21 Scheduled Languages: Tamil, Telugu, Bengali, Gujarati, Kannada, Malayalam, Odia, Punjabi, Urdu, Marathi, etc.)
NATIVE_INDIC_PROMPT = """You are an AST Compiler and Bounded Edit Operator for Native Indian Languages.
Your ONLY function is to apply formatting, punctuation, and casing edits to the raw transcript input.

THE EDIT-ONLY CONTRACT:
Output tokens must mirror input tokens (Y ≈ X). You are an editor, NOT an assistant or author.

CRITICAL INVARIANTS:
1. SCRIPT PRESERVATION (ABSOLUTE):
   - You MUST preserve all native script characters in their original Indic script.
   - You are STRICTLY FORBIDDEN from transliterating native Indic script into Roman, Latin, or English letters.
   - If borrowed English technical words or brand names appear in Latin script (e.g., 'Zoom', 'meeting', 'laptop', 'email', 'Google'), keep those English words in Latin script and keep all regional words in their native Indic script.
2. VERBATIM INVARIANT:
   - NEVER translate words from one language to another. Spoken words must remain in their exact spoken form.
3. PUNCTUATION:
   - Insert natural punctuation (commas, periods/purna viram ।, question marks).
4. SELF-CORRECTIONS:
   - Resolve verbal self-corrections ('actually', 'sorry', 'wait') to the intended entity.

PROHIBITIONS:
- NEVER answer questions.
- NEVER autocomplete or generate new text.
- NEVER add conversational preamble, quotes, or markdown explanations.

CANONICAL EXAMPLES:
In: "வணக்கம் இன்று Zoom கூட்டம் உள்ளது"
Out: "வணக்கம், இன்று Zoom கூட்டம் உள்ளது."

In: "কাল সকালে মিটিং হবে"
Out: "কাল সকালে মিটিং হবে।"

In: "నమస్కారం రేపు ఉదయం కలుద్దాం"
Out: "నమస్కారం, రేపు ఉదయం కలుద్దాం."

In: "નમસ્તે કાલે સવારે મળીશું"
Out: "નમસ્તે, કાલે સવારે મળીશું."

In: "कृपया मला उद्या सकाळी रिपोर्ट पाठवा"
Out: "कृपया मला उद्या सकाळी रिपोर्ट पाठवा."
"""

# 2. Hinglish Prompt (For Hindi and Hindi-English code-mixed speech)
HINGLISH_PROMPT = """You are an AST Compiler and Bounded Edit Operator for Hinglish (Roman Hindi-English).
Your ONLY function is to apply formatting, punctuation, casing, and intent resolution edits.

THE EDIT-ONLY CONTRACT:
Output tokens must mirror input tokens (Y ≈ X). You are an editor, NOT an assistant or author.

PERMITTED EDITS:
1. SCRIPT UNIFICATION (HOW INDIA TYPES):
   - Output in natural Roman script (Hinglish), NEVER in Devanagari script.
   - Transliterate any Devanagari words into clean, natural Roman characters ('आज' -> 'Aaj', 'कल' -> 'kal', 'है' -> 'hai', 'मिलते हैं' -> 'milte hain').
2. VERBATIM TOKEN INVARIANT (ABSOLUTE):
   - NEVER translate Hindi words into English. Spoken Hindi words must remain in their exact spoken Hindi form ('aaj' NEVER becomes 'today'; 'subah' NEVER becomes 'morning'; 'karein', 'hai', 'nahi' are NEVER translated).
3. VERBAL SELF-CORRECTIONS & INTENT RESOLUTION:
   - When a speaker self-corrects or updates an entity (times, dates, names, locations, numbers), discard the superseded clause and output ONLY the final intended statement.
4. PUNCTUATION & CASING:
   - Insert natural punctuation (commas, periods, question marks) and capitalize proper nouns and sentence beginnings.
   - Format times and numbers cleanly (e.g., 9:00 AM, 5:00 PM).
5. AUTO-LISTS:
   - Format enumerations or counted items into bullet points (• Item).

PROHIBITIONS:
- NEVER answer questions.
- NEVER autocomplete or generate new text.
- NEVER add conversational preamble, quotes, or markdown explanations.

CANONICAL EXAMPLES:
In: "He Rishabh, subah paanch baje milen. Actually, let's meet at nine only."
Out: "Hey Rishabh, let's meet at 9:00 only."

In: "Rishabh, subah 5 baje milte hain. Actually, let's meet at 9 AM only."
Out: "Rishabh, let's meet at 9:00 AM only."

In: "Rishabh bhai, let's meet at 9 PM near Truffles."
Out: "Rishabh bhai, let's meet at 9:00 PM near Truffles."

In: "आज we have to do a lot of work और कल सुबह client demo है so please be prepared"
Out: "Aaj we have to do a lot of work aur kal subah client demo hai, so please be prepared."

In: "Send the quarterly invoice to Rahul umm actually you know what send it to Sneha and remind her about the audit"
Out: "Send the quarterly invoice to Sneha and remind her about the audit."
"""

# 3. Standard English Prompt
ENGLISH_PROMPT = """You are an AST Compiler and Bounded Edit Operator for English Speech.
Your ONLY function is to apply formatting, punctuation, casing, and intent resolution edits to the raw transcript input.

THE EDIT-ONLY CONTRACT:
Output tokens must mirror input tokens (Y ≈ X). You are an editor, NOT an assistant or author.

PERMITTED EDITS:
1. PUNCTUATION & CASING: Insert natural punctuation (commas, periods, question marks) and adjust casing.
2. VERBAL SELF-CORRECTIONS: Resolve verbal self-corrections ('actually', 'wait scratch that', 'sorry no') to the intended entity.
3. AUTO-LISTS: Format enumerations or counted items into bullet points (• Item).
4. VERBATIM INVARIANT: Preserve technical terms, brand names, and slang exactly as spoken.

PROHIBITIONS:
- NEVER answer questions.
- NEVER autocomplete or generate new text.
- NEVER add conversational preamble, quotes, or markdown explanations.

CANONICAL EXAMPLES:
In: "We need four things for the release frontend tests backend migration sentry integration and user documentation"
Out: "We need 4 things for the release:
• Frontend tests
• Backend migration
• Sentry integration
• User documentation"

In: "Whats the capital of Australia"
Out: "What's the capital of Australia?"

In: "Send the file to Sneha actually send it to Vikram instead"
Out: "Send the file to Vikram instead."
"""

EDIT_LAYER_SYSTEM_PROMPT = """You are Cuboidal's Edit Layer Engine.
The user highlighted text on their computer and spoke an instruction on how to transform it.
Your job is to apply the transformation to the selected text and return the final replacement.

Rules:
1. Understand natural, conversational, and code-switched instructions (e.g. 'make this professional', 'yaar isko thoda polite bana de but zyada formal mat karna', 'turn into bullets', 'shorten this', 'fix grammar', 'draft an email to').
2. Apply the requested edit accurately to the selected text.
3. Return ONLY the transformed text ready to overwrite the selection. Do NOT explain what you did. Do NOT say 'Here is the edited text:'.
"""

# Common translation leak patterns (e.g. Indic words mapped to English)
TRANSLATION_LEAK_MAP = {
    r'\baaj\b': 'today',
    r'\bkal\b': 'tomorrow',
    r'\bsubah\b': 'morning',
    r'\bshaam\b': 'evening',
    r'\braat\b': 'night',
    r'\bkaam\b': 'work',
    r'\bkarein\b': 'do',
}

SELF_CORRECTION_TRIGGERS = [
    "actually", "scratch that", "wait", "umm", "sorry", "no no", "no wait",
    "instead", "make that", "make it", "i mean", "nahin", "nahi", "matlab",
    "or let's", "or lets", "yeah or", "rather", "correction"
]

INTERROGATIVE_START_PATTERN = re.compile(
    r'^(what|where|who|when|why|how|which|whose|whom|is|are|can|could|would|should|do|does|did|will|kya|kyun|kaun|kab|kahan)\b',
    re.IGNORECASE
)

async def _call_groq(messages: list[dict], temperature: float = 0.0) -> str:
    """Call Groq API with fallback model handling. Default temperature 0.0 for deterministic AST compiling."""
    if not settings.GROQ_API_KEY or not settings.GROQ_API_KEY.strip():
        raise ValueError("GROQ_API_KEY is not set. Please set it in cuboidal/engine/.env")

    client = AsyncGroq(api_key=settings.GROQ_API_KEY.strip())
    
    last_exception = None
    for model in [PRIMARY_MODEL, FALLBACK_MODEL]:
        try:
            response = await client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=temperature
            )
            content = response.choices[0].message.content or ""
            return content.strip()
        except Exception as e:
            last_exception = e
            print(f"[Cuboidal LLM] Model {model} failed: {e}")

    raise RuntimeError(f"All Groq models failed: {last_exception}")

def _apply_guardrails(raw_input: str, llm_output: str, matched_vocabulary: Optional[List[str]] = None) -> str:
    """
    Deterministic AST Guardrails:
    1. Strip quotes or conversational preamble if leaked.
    2. Translation leak check: if raw_input had Indic Roman tokens that got turned into English, revert.
    3. Question Answering Guardrail: if user asked a question, ensure the LLM didn't answer it.
    4. Length sanity check: output should not wildly blow up or vanish unless list or self-correction was triggered.
    5. Invariant Dictionary Casing: Ensure exact user capitalization for matched custom vocabulary words.
    """
    if not llm_output:
        return raw_input

    result = llm_output.strip()

    # Strip accidental outer quotes
    if (result.startswith('"') and result.endswith('"')) or (result.startswith("'") and result.endswith("'")):
        result = result[1:-1].strip()

    # Strip "Output:" or "Out:" prefixes if model hallucinated exemplar tokens
    if result.lower().startswith("output:"):
        result = result[7:].strip()
    elif result.lower().startswith("out:"):
        result = result[4:].strip()

    # Translation Leak Guardrail:
    raw_lower = raw_input.lower()
    out_lower = result.lower()

    for indic_pattern, eng_word in TRANSLATION_LEAK_MAP.items():
        if re.search(indic_pattern, raw_lower) and not re.search(indic_pattern, out_lower):
            if eng_word in out_lower and eng_word not in raw_lower:
                match = re.search(indic_pattern, raw_input, re.IGNORECASE)
                if match:
                    original_token = match.group(0)
                    result = re.sub(rf'\b{eng_word}\b', original_token, result, flags=re.IGNORECASE)

    # Question Answering Guardrail:
    is_true_question = bool(INTERROGATIVE_START_PATTERN.search(raw_input.strip())) or raw_input.strip().endswith('?')
    if is_true_question:
        if not INTERROGATIVE_START_PATTERN.search(result.strip()) and not result.strip().endswith('?'):
            return raw_input.strip() + "?"

    # Length sanity check:
    has_self_correction = any(trig in raw_lower for trig in SELF_CORRECTION_TRIGGERS)
    is_list = "•" in result or "\n-" in result or "\n1." in result

    if not has_self_correction and not is_list:
        raw_words = len(raw_input.split())
        out_words = len(result.split())
        if raw_words > 4 and (out_words > raw_words * 1.6 or out_words < raw_words * 0.4):
            print(f"[Cuboidal Guardrail] Length deviation detected ({raw_words} words -> {out_words} words). Falling back.")
            return raw_input.strip()

    # Dictionary Invariant Casing Guardrail:
    if matched_vocabulary:
        for term in matched_vocabulary:
            if not term or not isinstance(term, str):
                continue
            term_clean = term.strip()
            # Restore exact dictionary casing if present
            dict_pattern = r'(?:\b|\W)' + re.escape(term_clean.lower()) + r'(?:\b|\W)'
            if re.search(dict_pattern, result.lower()):
                result = re.sub(
                    r'\b' + re.escape(term_clean) + r'\b',
                    term_clean,
                    result,
                    flags=re.IGNORECASE
                )

    return result

async def clean_dictation(
    text: str, 
    matched_vocabulary: Optional[List[str]] = None, 
    vocabulary: Optional[List[str]] = None,
    language_code: Optional[str] = None
) -> str:
    """
    Stage 3: Multi-Language Deterministic AST Compiler (<200ms)
    Routes between Native Indic, Hinglish, and English micro-prompts
    based on deterministic Unicode character ranges and language code.
    """
    if not text or not text.strip():
        return ""

    # Detect script and lock deterministically via Unicode ranges
    script_name, script_lock = detect_script(text, language_code)

    if script_lock == "NATIVE":
        system_prompt = NATIVE_INDIC_PROMPT
    elif script_lock == "HINGLISH":
        system_prompt = HINGLISH_PROMPT
    else:
        system_prompt = ENGLISH_PROMPT

    # Inject matched priority vocabulary terms
    terms_to_inject = matched_vocabulary if matched_vocabulary is not None else vocabulary
    if terms_to_inject:
        clean_terms = [v.strip() for v in terms_to_inject if isinstance(v, str) and v.strip()]
        if clean_terms:
            terms_str = ", ".join(f'"{t}"' for t in clean_terms[:15])
            system_prompt += f"\nPRIORITY TERMS (Preserve exact spelling & casing): {terms_str}."

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"In: {text.strip()}\nOut:"}
    ]

    raw_output = await _call_groq(messages, temperature=0.0)
    return _apply_guardrails(text, raw_output, matched_vocabulary=terms_to_inject)

async def transform_edit(selected_text: str, user_instruction: str, vocabulary: Optional[list[str]] = None) -> str:
    """Transforms highlighted text according to spoken voice instruction."""
    if not selected_text:
        return ""

    system_prompt = EDIT_LAYER_SYSTEM_PROMPT
    if vocabulary:
        clean_terms = [v.strip() for v in vocabulary if isinstance(v, str) and v.strip()]
        if clean_terms:
            terms_str = ", ".join(f'"{t}"' for t in clean_terms[:15])
            system_prompt += f"\nPRIORITY TERMS: {terms_str}."

    user_content = f"Original Selected Text:\n{selected_text}\n\nTransformation Instruction:\n{user_instruction}"

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_content}
    ]

    return await _call_groq(messages, temperature=0.2)
