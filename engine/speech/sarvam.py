import io
from typing import Optional, Dict, Any
import httpx
from engine.config import settings

SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text"
SARVAM_TRANSLATE_URL = "https://api.sarvam.ai/translate"

LANGUAGE_CODE_MAP = {
    # 22 Official Scheduled Indian Languages + English
    "hindi": "hi-IN",
    "bengali": "bn-IN",
    "bangla": "bn-IN",
    "marathi": "mr-IN",
    "telugu": "te-IN",
    "tamil": "ta-IN",
    "gujarati": "gu-IN",
    "urdu": "ur-IN",
    "kannada": "kn-IN",
    "odia": "od-IN",
    "oriya": "od-IN",
    "malayalam": "ml-IN",
    "punjabi": "pa-IN",
    "assamese": "as-IN",
    "asamiya": "as-IN",
    "maithili": "mai-IN",
    "santali": "sat-IN",
    "santhali": "sat-IN",
    "kashmiri": "ks-IN",
    "nepali": "ne-IN",
    "konkani": "kok-IN",
    "sindhi": "sd-IN",
    "dogri": "doi-IN",
    "manipuri": "mni-IN",
    "meitei": "mni-IN",
    "bodo": "brx-IN",
    "sanskrit": "sa-IN",
    "english": "en-IN",
    "hinglish": "hi-IN",
    "tanglish": "ta-IN",
    "tenglish": "te-IN"
}

def resolve_language_code(language_name: str) -> str:
    """Resolves language name (e.g. 'marathi') to Sarvam language code (e.g. 'mr-IN')."""
    return LANGUAGE_CODE_MAP.get(language_name.lower().strip(), "hi-IN")

async def transcribe_audio(
    audio_bytes: bytes, 
    filename: str = "audio.webm",
    model: str = "saaras:v4",
    mode: str = "codemix",
    language_code: str = "unknown"
) -> str:
    """
    Transcribes audio using Sarvam AI's Saaras:v4 model.
    Default mode is 'codemix' for natural Indian multilingual and Hinglish speech.
    Default language_code is 'unknown' for automatic language detection.
    """
    if not settings.SARVAM_API_KEY or not settings.SARVAM_API_KEY.strip():
        raise ValueError("SARVAM_API_KEY is not set. Please set it in cuboidal/engine/.env")

    headers = {
        "api-subscription-key": settings.SARVAM_API_KEY.strip()
    }

    # Determine mime-type
    content_type = "audio/wav" if filename.endswith(".wav") else "audio/webm"

    files = {
        "file": (filename, audio_bytes, content_type)
    }
    data = {
        "model": model,
        "mode": mode,
        "language_code": language_code
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            SARVAM_STT_URL,
            headers=headers,
            files=files,
            data=data
        )

        if response.status_code != 200:
            error_detail = response.text
            try:
                err_json = response.json()
                error_detail = err_json.get("message") or err_json.get("error") or response.text
            except Exception:
                pass
            raise RuntimeError(f"Sarvam STT failed ({response.status_code}): {error_detail}")

        result = response.json()
        transcript = result.get("transcript") or result.get("text") or ""
        return transcript.strip()

async def translate_text(
    text: str,
    target_language: str,
    source_language: str = "auto",
    model: str = "mayura:v1"
) -> str:
    """
    Translates text using Sarvam AI's Mayura translation model.
    Optimized for conversational, code-mixed Indian languages.
    """
    if not settings.SARVAM_API_KEY or not settings.SARVAM_API_KEY.strip():
        raise ValueError("SARVAM_API_KEY is not set. Please set it in cuboidal/engine/.env")

    headers = {
        "api-subscription-key": settings.SARVAM_API_KEY.strip(),
        "Content-Type": "application/json"
    }

    # Resolve target language code if given as human name (e.g. 'marathi' -> 'mr-IN')
    target_code = resolve_language_code(target_language) if "-" not in target_language else target_language

    payload = {
        "input": text,
        "source_language_code": source_language,
        "target_language_code": target_code,
        "model": model
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            SARVAM_TRANSLATE_URL,
            headers=headers,
            json=payload
        )

        if response.status_code != 200:
            error_detail = response.text
            try:
                err_json = response.json()
                error_detail = err_json.get("message") or err_json.get("error") or response.text
            except Exception:
                pass
            raise RuntimeError(f"Sarvam Translate failed ({response.status_code}): {error_detail}")

        result = response.json()
        translated = result.get("translated_text") or result.get("text") or ""
        return translated.strip()
