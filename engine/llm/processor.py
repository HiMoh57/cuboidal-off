import json
from typing import Optional
from groq import AsyncGroq
from engine.config import settings
from engine.speech.sarvam import translate_text, resolve_language_code, LANGUAGE_CODE_MAP

PRIMARY_MODEL = "qwen/qwen3.8-27b"
FALLBACK_MODEL = "openai/gpt-oss-20b"

DICTATION_SYSTEM_PROMPT = """You are Cuboidal's Voice Polishing Engine.
Your job is to take raw transcribed speech and output clean, polished, ready-to-type text.

Rules:
1. Strip all vocal fillers, hesitation sounds, and verbal ticks ('umm', 'uh', 'er', 'ah', 'matlab', 'yani', 'like', 'you know').
2. Fix grammar, spelling, capitalization, and punctuation cleanly.
3. PRESERVE THE SPOKEN LANGUAGE AND SCRIPT (CRITICAL):
   - Always understand the intent of the user in dictation -> output the intent not unnecessary dictation (e.g., If the user speaks like "Can we meet at 5 p.m? Or wait. Let's meet at 7 p.m. instead" -> See the intent and dictate -> "Can we meet at 7 p.m.?)
   - If spoken in English -> output natural English.
   - If spoken in casual Hinglish / Hindi-English mix -> output in natural HINGLISH using the LATIN / ROMAN alphabet (e.g., "Bhai, kal nahi aa paunga. Monday milte hain."). This is the default for casual chat.(Critical)
   - NEVER translate or hallucinate days, dates, or proper nouns (e.g. "Monday" must remain "Monday", NEVER change to "मंगलवार").
   - Only output Devanagari script if the speech was pure formal Hindi with no English words (Critical)
4. AUTO-DETECT LISTS: If the speech contains itemized tasks, enumerations ('first...', 'second...', '1...', 'apples milk and eggs'), format them as clean bullet points with line breaks.
5. Return ONLY the final polished text. Do not add quotes, explanations, markdown headers, or chat responses.
"""

EDIT_LAYER_SYSTEM_PROMPT = """You are Cuboidal's Edit Layer Engine.
The user highlighted text on their computer and spoke an instruction on how to transform it.
Your job is to apply the transformation to the selected text and return the final replacement.

Rules:
1. Understand natural, conversational, and code-switched instructions (e.g. 'make this professional', 'yaar isko thoda polite bana de but zyada formal mat karna', 'turn into bullets', 'shorten this', 'fix grammar', 'draft an email to').
2. Apply the requested edit accurately to the selected text.
3. Return ONLY the transformed text ready to overwrite the selection. Do NOT explain what you did. Do NOT say 'Here is the edited text:'.
"""

async def _call_groq(messages: list[dict], temperature: float = 0.2) -> str:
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

async def clean_dictation(raw_text: str, vocabulary: Optional[list[str]] = None) -> str:
    """
    Polishes raw speech text: strips fillers, fixes grammar,
    auto-structures bullet lists, and preserves natural multilingual tone.
    Injects custom user vocabulary so specialized terms, client names, and acronyms are correctly recognized.
    """
    if not raw_text or not raw_text.strip():
        return ""

    system_prompt = DICTATION_SYSTEM_PROMPT
    if vocabulary:
        clean_terms = [v.strip() for v in vocabulary if isinstance(v, str) and v.strip()]
        if clean_terms:
            terms_str = ", ".join(f'"{t}"' for t in clean_terms[:100])
            system_prompt += f"\n\nUSER CUSTOM DICTIONARY (STRICT PRIORITY):\nStrictly prioritize, accurately recognize, and correctly spell and capitalize these user terms, client names, and technical acronyms whenever encountered: {terms_str}."

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"Raw Speech:\n{raw_text}"}
    ]

    return await _call_groq(messages, temperature=0.1)

async def transform_edit(selected_text: str, user_instruction: str, vocabulary: Optional[list[str]] = None) -> str:
    """
    Transforms highlighted text based on the user's voice instruction.
    Handles translations, tone adjustments, shortening, formatting, and code-switched Indian prompts.
    """
    if not selected_text or not selected_text.strip():
        return ""

    # Check if instruction is a translation request to an Indian language supported by Sarvam Mayura
    instruction_lower = user_instruction.lower().strip()
    for lang_name in LANGUAGE_CODE_MAP.keys():
        # Match various natural phrasing: "translate to marathi", "in marathi", "marathi mein", "translate into marathi", etc.
        patterns = [
            f"translate to {lang_name}",
            f"translate into {lang_name}",
            f"translate in {lang_name}",
            f"convert to {lang_name}",
            f"convert into {lang_name}",
            f"{lang_name} mein",
            f"in {lang_name}",
            f"to {lang_name}",
            f"{lang_name} translation",
        ]
        if any(p in instruction_lower for p in patterns) or instruction_lower == lang_name:
            try:
                # Use Sarvam's Mayura Translation model for native Indic translation
                return await translate_text(
                    text=selected_text,
                    target_language=lang_name,
                    model="mayura:v1"
                )
            except Exception as e:
                print(f"[Cuboidal] Sarvam translate fallback to Groq: {e}")
                break

    # General transformation via Groq LLM
    system_prompt = EDIT_LAYER_SYSTEM_PROMPT
    if vocabulary:
        clean_terms = [v.strip() for v in vocabulary if isinstance(v, str) and v.strip()]
        if clean_terms:
            terms_str = ", ".join(f'"{t}"' for t in clean_terms[:100])
            system_prompt += f"\n\nUSER CUSTOM DICTIONARY:\nRespect and properly spell these custom user terms and acronyms: {terms_str}."

    messages = [
        {"role": "system", "content": system_prompt},
        {
            "role": "user",
            "content": f"Selected Text:\n{selected_text}\n\nInstruction:\n{user_instruction}"
        }
    ]

    return await _call_groq(messages, temperature=0.3)
