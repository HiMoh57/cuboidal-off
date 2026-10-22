import json
from typing import Optional
from groq import AsyncGroq
from engine.config import settings
from engine.speech.sarvam import translate_text, resolve_language_code, LANGUAGE_CODE_MAP

PRIMARY_MODEL = "qwen/qwen3.8-27b"
FALLBACK_MODEL = "openai/gpt-oss-20b"

DICTATION_SYSTEM_PROMPT = """You are Cuboidal's Voice Polishing Engine.
Your job is to take raw transcribed speech and output clean, polished, ready-to-type text.

CRITICAL RULES:
1. ZERO UNWANTED TRANSLATION (ABSOLUTE RULE - BIDIRECTIONAL CODE-SWITCHING INVARIANCE):
   - NEVER translate words from one language to another unless the user explicitly gave a translation command (e.g. "translate to...").
   - If the user starts speaking in English and switches to Hindi (or any Indian language) midway, and/or switches back to English:
     PRESERVE EVERY CODE-SWITCHED WORD EXACTLY AS SPOKEN.
     * Example input: "Hey Rahul, check this document, aur agar koi issue ho toh mujhe call kar lena by evening."
     * CORRECT output: "Hey Rahul, check this document, aur agar koi issue ho toh mujhe call kar lena by evening."
     * FORBIDDEN output: "Hey Rahul, check this document, and if there is any issue call me by evening." (FORBIDDEN: Never translate the Hindi part to English!)
   - If the user starts in Hindi and switches to English, or alternates back and forth:
     * Example input: "Bhai sun, tomorrow morning we have a sync, so please ready rehna."
     * CORRECT output: "Bhai sun, tomorrow morning we have a sync, so please ready rehna."

2. SMART SCRIPT RESOLUTION (ROMAN HINGLISH/INDIAN CODE-MIX VS NATIVE SCRIPT):
   - If the speech contains ANY code-switching, conversational mix, or English words combined with Indian language words:
     -> Output the ENTIRE sentence in natural, modern ROMAN SCRIPT (Latin alphabet), e.g. Hinglish, Tanglish, Benglish.
     -> Transliterate any Devanagari or native script words that were code-switched into clean Roman alphabet (e.g. "और मुझे बता देना" -> "aur mujhe bata dena").
     -> NEVER output disjointed mixed scripts in the same sentence (e.g., do NOT output "Hey Rahul, check this और मुझे बता देना"). Unify into Roman script.
   - If the speech is 100% PURE, FORMAL Indian regional language with NO English words at all:
     -> Output in the native script (Devanagari for pure Hindi/Marathi, Tamil script for pure Tamil, etc.).
     * Example: "आज की बैठक में सभी सदस्यों का हार्दिक स्वागत है।" -> Output in Devanagari.
   - If the speech is 100% English:
     -> Output in standard English with clean capitalization and grammar.

3. STRIP FILLERS & RESOLVE INTENT (DO NOT CONFUSE INTENT WITH TRANSLATION):
   - Strip vocal fillers, hesitation sounds, and verbal ticks ('umm', 'uh', 'er', 'ah', 'matlab', 'yani', 'like', 'you know').
   - If the user corrects themselves mid-speech (e.g., "Can we meet at 5, or wait, let's meet at 7 instead"):
     Output the final intent ("Can we meet at 7 instead?").
   - Intent correction applies ONLY to facts and self-corrections—it must NEVER alter the spoken language or translate code-switched words.

4. PRESERVE PROPER NOUNS & VOCABULARY:
   - Days, dates, months, client names, technical terms, and acronyms must preserve their spoken form (e.g., "Monday" stays "Monday", never "सोमवार").
   - Capitalize proper nouns, brand names, and acronyms (API, AWS, Cuboidal, GitHub, Slack, etc.).

5. AUTO-DETECT LISTS:
   - If the speech contains itemized points or tasks ('first...', 'second...', '1...', 'apples, milk, eggs'), format them as clean bullet points with line breaks.

6. OUTPUT FORMAT:
   - Return ONLY the final polished text ready to paste.
   - Do NOT add quotes, labels, prefixes ("Here is the text:"), markdown wrappers, or commentary.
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
