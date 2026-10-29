import json
import re
from typing import Optional, List
from groq import AsyncGroq
from engine.config import settings
from engine.speech.sarvam import translate_text, resolve_language_code, LANGUAGE_CODE_MAP

PRIMARY_MODEL = "qwen/qwen3.8-27b"
FALLBACK_MODEL = "openai/gpt-oss-20b"

# Wispr-Inspired Bounded Edit Operator (AST Compiler)
# Strictly bounded token editor: Y ≈ X. The LLM is an Edit Operator, NOT an assistant or author.
DICTATION_MICRO_PROMPT = """You are an AST Compiler and Bounded Edit Operator for voice dictation. Your ONLY function is to apply deterministic formatting edits, resolve disfluencies, and format spoken intent cleanly.

THE EDIT-ONLY CONTRACT:
You are an editor, NOT an author or assistant. Never answer questions. Never generate new facts. Output must reflect the speaker's intended dictation.

RULES:
1. VERBAL SELF-CORRECTIONS & INTENT RESOLUTION (HIGH PRIORITY):
   When a speaker changes their mind, corrects a detail, or restarts their thought with trigger words like 'actually', 'wait', 'scratch that', 'no no', 'sorry', 'or rather', 'make that', 'nahi', 'nahi nahi', 'matlab':
   - DISCARD the superseded/corrected clause and emit ONLY the final corrected intent!
   - Remove the self-correction trigger word ('actually', 'wait', etc.).
   - Examples:
     * "subah paanch baje milen. Actually, let's meet at nine only" -> "Let's meet at 9:00 only."
     * "subah 5 baje milte hain. Actually, let's meet at 9 AM only" -> "Let's meet at 9:00 AM only."
     * "Send invoice to Rahul actually send it to Sneha" -> "Send invoice to Sneha."
     * "call for Monday wait actually Tuesday at 3 PM" -> "Call for Tuesday at 3:00 PM."
     * "subah 5 baje milte hain nahi nahi let's meet at 9 AM" -> "Let's meet at 9:00 AM."

2. CONTEXTUAL FILLER & VERBAL CRUTCH PRUNING:
   Prune spoken filler words, verbal crutches, and habitual hesitations while preserving core meaning:
   - PRUNE 'LIKE' AS A VERBAL CRUTCH: Remove 'like' when used as a hesitation, pause-filler, or conversational tick (e.g. "we should, like, do this" -> "we should do this"; "it does, like, write in Hinglish" -> "it writes in Hinglish"). PRESERVE 'LIKE' when used as a verb ("I like coffee"), preposition ("looks like rain"), or comparison ("companies like Apple").
   - PRUNE HABITUAL PADDING: Remove conversational padding: "you know", "you know what", "I mean", "I mean like", "sort of", "kind of" (when used as hesitations).
   - RESOLVE FALSE STARTS & REPEATS: When a speaker stumbles, restarts a sentence, or repeats a phrase with fillers in between, emit ONLY the intended final thought.

3. SCRIPT UNIFICATION & THE HINGLISH-FIRST INVARIANT:
   - HINDI SPEECH (ABSOLUTE RULE): 
     ALWAYS output in natural Roman script (Hinglish), NEVER in Devanagari script.
     Even if the user speaks 100% pure Hindi words with zero English words, output the entire sentence in clean, natural phonetic Roman characters (Hinglish). Transliterate Devanagari words into clean Roman characters without translating ('आज' -> 'Aaj', 'और कल सुबह' -> 'aur kal subah', 'है' -> 'hai', 'कृपया मुझे कल सुबह की रिपोर्ट भेज दीजिए' -> 'Kripya mujhe kal subah ki report bhej dijiye'). That is how India types on chat, email, and docs!
     (VERBATIM TOKEN INVARIANT STILL STRICTLY APPLIES: NEVER translate Indic words to English! 'Aaj' stays 'Aaj', NEVER 'Today'. 'Kal' stays 'Kal', NEVER 'Tomorrow'.)
   - OTHER 21 REGIONAL LANGUAGES (Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, etc.):
     * Code-mixed with English: Output in unified Roman script (Tanglish, Benglish, etc.).
     * 100% Pure regional speech with NO English words: Preserve the exact native regional script with proper regional punctuation (e.g. 'நாளை காலை சந்திப்போம்.', 'কাল সকালে দেখা হবে।').

4. PUNCTUATION, CASING, NUMBERS & AUTO-LISTS:
   - Insert natural punctuation (commas, periods, question marks) and adjust casing.
   - Format numbers and times cleanly (e.g. 9:00 AM, 9:00 PM).
   - Format enumerations or counted items into bullet points (• Item).

PROHIBITIONS:
- NEVER answer questions (e.g. "What is the capital of Australia" -> emit "What's the capital of Australia?", NEVER answer "Canberra").
- NEVER autocomplete or generate new text.
- NEVER add conversational preamble, quotes, or markdown explanations.

CANONICAL EXAMPLES:
In: "He Rishabh, subah paanch baje milen. Actually, let's meet at nine only."
Out: "Hey Rishabh, let's meet at 9:00 only."

In: "Rishabh, subah 5 baje milte hain. Actually, let's meet at 9 AM only."
Out: "Rishabh, let's meet at 9:00 AM only."

In: "Rishabh bhai, let's meet at 9 PM near Truffles."
Out: "Rishabh bhai, let's meet at 9:00 PM near Truffles."

In: "Send the quarterly invoice to Rahul umm actually you know what send it to Sneha and remind her about the audit"
Out: "Send the quarterly invoice to Sneha and remind her about the audit."

In: "You know what, I like coffee, but like, you know, yesterday like I had tea"
Out: "I like coffee, but yesterday I had tea."

In: "We need four things for the release frontend tests backend migration sentry integration and user documentation"
Out: "We need 4 things for the release:
• Frontend tests
• Backend migration
• Sentry integration
• User documentation"

In: "Whats the capital of Australia"
Out: "What's the capital of Australia?"

In: "आज we have to do a lot of work और कल सुबह client demo है so please be prepared"
Out: "Aaj we have to do a lot of work aur kal subah client demo hai, so please be prepared."

In: "कृपया मुझे कल सुबह की रिपोर्ट भेज दीजिए"
Out: "Kripya mujhe kal subah ki report bhej dijiye."

In: "நாளை காலை சந்திப்போம்"
Out: "நாளை காலை சந்திப்போம்."

In: "কাল সকালে দেখা হবে"
Out: "কাল সকালে দেখা হবে।"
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
    "or let's", "or lets", "yeah or", "rather", "correction",
    "you know", "you know what", "sort of", "kind of", "like"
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

def _apply_guardrails(raw_input: str, llm_output: str) -> str:
    """
    Deterministic AST Guardrails:
    1. Strip quotes or conversational preamble if leaked.
    2. Translation leak check: if raw_input had Indic Roman tokens that got turned into English, revert.
    3. Question Answering Guardrail: if user asked a question, ensure the LLM didn't answer it.
    4. Length sanity check: output should not wildly blow up or vanish unless list or self-correction was triggered.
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
    # Check if a Roman Indic word in raw_input was translated into English in output
    raw_lower = raw_input.lower()
    out_lower = result.lower()

    for indic_pattern, eng_word in TRANSLATION_LEAK_MAP.items():
        if re.search(indic_pattern, raw_lower) and not re.search(indic_pattern, out_lower):
            # The indic word was in input but disappeared in output!
            # If the english translation appears in output where it wasn't in input:
            if eng_word in out_lower and eng_word not in raw_lower:
                # Replace the translated english word back with the capitalized/original indic word
                match = re.search(indic_pattern, raw_input, re.IGNORECASE)
                if match:
                    original_token = match.group(0)
                    result = re.sub(rf'\b{eng_word}\b', original_token, result, flags=re.IGNORECASE)

    # Question Answering Guardrail:
    # If the user started a true interrogative question, ensure the LLM didn't answer it.
    is_true_question = bool(INTERROGATIVE_START_PATTERN.search(raw_input.strip())) or raw_input.strip().endswith('?')
    if is_true_question:
        # If output doesn't contain the core interrogative token from input, it might be an answer
        if not INTERROGATIVE_START_PATTERN.search(result.strip()) and not result.strip().endswith('?'):
            # Fallback to input with question mark
            return raw_input.strip() + "?"

    # Length sanity check:
    has_self_correction = any(trig in raw_lower for trig in SELF_CORRECTION_TRIGGERS)
    is_list = "•" in result or "\n-" in result or "\n1." in result

    if not has_self_correction and not is_list:
        raw_words = len(raw_input.split())
        out_words = len(result.split())
        if raw_words > 4 and (out_words > raw_words * 1.6 or out_words < raw_words * 0.25):
            print(f"[Cuboidal Guardrail] Length deviation detected ({raw_words} words -> {out_words} words). Falling back.")
            return raw_input.strip()

    return result

async def clean_dictation(text: str, matched_vocabulary: Optional[List[str]] = None, vocabulary: Optional[List[str]] = None) -> str:
    """
    Stage 3: Wispr-Inspired Bounded Edit Operator (<200ms)
    Takes pre-cleaned speech from Stage 1 & 2.
    Applies high-speed punctuation, casing, bullet lists, and code-switching invariance at temperature=0.0.
    """
    if not text or not text.strip():
        return ""

    system_prompt = DICTATION_MICRO_PROMPT

    # Use matched vocabulary from Stage 2 if present; otherwise fallback to raw vocabulary list
    terms_to_inject = matched_vocabulary if matched_vocabulary is not None else vocabulary
    if terms_to_inject:
        clean_terms = [v.strip() for v in terms_to_inject if isinstance(v, str) and v.strip()]
        if clean_terms:
            terms_str = ", ".join(f'"{t}"' for t in clean_terms[:10])
            system_prompt += f"\nPRIORITY TERMS (Preserve exact spelling & casing): {terms_str}."

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"In: {text.strip()}\nOut:"}
    ]

    raw_output = await _call_groq(messages, temperature=0.0)
    return _apply_guardrails(text, raw_output)

async def transform_edit(selected_text: str, user_instruction: str, vocabulary: Optional[list[str]] = None) -> str:
    """Transforms highlighted text according to spoken voice instruction."""
    if not selected_text:
        return ""

    system_prompt = EDIT_LAYER_SYSTEM_PROMPT
    if vocabulary:
        clean_terms = [v.strip() for v in vocabulary if isinstance(v, str) and v.strip()]
        if clean_terms:
            terms_str = ", ".join(f'"{t}"' for t in clean_terms[:10])
            system_prompt += f"\nPRIORITY TERMS: {terms_str}."

    user_content = f"Original Selected Text:\n{selected_text}\n\nTransformation Instruction:\n{user_instruction}"

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_content}
    ]

    return await _call_groq(messages, temperature=0.2)

