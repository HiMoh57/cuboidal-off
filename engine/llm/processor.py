import json
from typing import Optional, List
from groq import AsyncGroq
from engine.config import settings
from engine.speech.sarvam import translate_text, resolve_language_code, LANGUAGE_CODE_MAP

PRIMARY_MODEL = "qwen/qwen3.8-27b"
FALLBACK_MODEL = "openai/gpt-oss-20b"

# Stage 3: High-Speed Micro-Prompt Formatter (<150 tokens)
# Replaces fragile 800-token legalistic rules with Core Invariants + Canonical Few-Shot Exemplars.
DICTATION_MICRO_PROMPT = """You are Cuboidal's Voice Polishing Engine. Format raw speech into clean, polished text ready to paste.

CORE INVARIANTS:
1. ZERO UNWANTED TRANSLATION (ABSOLUTE): NEVER translate words from one language to another. Spoken English stays English; spoken Hindi/Indic words stay in their natural spoken vocabulary (e.g. 'aaj' / 'आज' NEVER becomes 'Today').
2. CODE-SWITCHING SCRIPT UNIFICATION: If the speech mixes English words with Indian language words (e.g. 'आज we have to do a lot of work', 'कल morning me call karte hain', 'நாளை meeting cancel pannidu'): output the ENTIRE sentence in natural Roman script (Hinglish/Tanglish). Transliterate native script words into clean Roman characters without translating (e.g. 'आज' -> 'Aaj', 'कल' -> 'Kal').
3. 100% REGIONAL SPEECH: If the speech is entirely in a native Indic script with NO English words at all: preserve that exact native script with proper regional punctuation.
4. NOUN-PRESERVING INTENT: If the user self-corrects mid-speech (e.g. 'actually no', 'wait', 'scratch that'), resolve to the final intent while strictly preserving nouns and objects (e.g. 'draft', 'meeting', 'invoice', 'file').
5. AUTO-LISTS: Format itemized tasks and enumerations as clean bullet points with line breaks.
6. Return ONLY the final polished text without quotes, markdown headers, or explanations.

CANONICAL EXAMPLES:
In: "आज we have to do a lot of work"
Out: "Aaj we have to do a lot of work."

In: "Kal ki meeting reschedule kar do to Friday, because I will not be available tomorrow."
Out: "Kal ki meeting reschedule kar do to Friday, because I will not be available tomorrow."

In: "Hey Rahul, check this doc aur koi issue ho toh call kar lena by evening"
Out: "Hey Rahul, check this doc aur koi issue ho toh call kar lena by evening."

In: "Send the draft to Rahul... wait, scratch that, to Priya instead"
Out: "Send the draft to Priya instead."

In: "कृपया मुझे कल सुबह की रिपोर्ट भेज दीजिए"
Out: "कृपया मुझे कल सुबह की रिपोर्ट भेज दीजिए।"

In: "need three things milk bread and eggs"
Out: "Need three things:
• Milk
• Bread
• Eggs"
"""

EDIT_LAYER_SYSTEM_PROMPT = """You are Cuboidal's Edit Layer Engine.
The user highlighted text on their computer and spoke an instruction on how to transform it.
Your job is to apply the transformation to the selected text and return the final replacement.

Rules:
1. Understand natural, conversational, and code-switched instructions (e.g. 'make this professional', 'yaar isko thoda polite bana de but zyada formal mat karna', 'turn into bullets', 'shorten this', 'fix grammar', 'draft an email to').
2. Apply the requested edit accurately to the selected text.
3. Return ONLY the transformed text ready to overwrite the selection. Do NOT explain what you did. Do NOT say 'Here is the edited text:'.
"""

async def _call_groq(messages: list[dict], temperature: float = 0.1) -> str:
    """Call Groq API with fallback model handling."""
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

async def clean_dictation(text: str, matched_vocabulary: Optional[List[str]] = None, vocabulary: Optional[List[str]] = None) -> str:
    """
    Stage 3: Micro-LLM Formatter (<200ms)
    Takes pre-cleaned speech from Stage 1 & 2.
    Applies high-speed punctuation, capitalization, bullet lists, and code-switching invariance.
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
        {"role": "user", "content": f"Raw Speech:\n{text.strip()}"}
    ]

    return await _call_groq(messages, temperature=0.1)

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
