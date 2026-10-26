import io
import json
import base64
from typing import Optional, Dict, Any, AsyncGenerator
import httpx
from websockets.asyncio.client import connect as ws_connect
from engine.config import settings

SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text"
SARVAM_TRANSLATE_URL = "https://api.sarvam.ai/translate"
SARVAM_REALTIME_WS_URL = "wss://api.sarvam.ai/speech-to-text-realtime/ws"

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
    language_code: str = "hi-IN"
) -> str:
    """
    Transcribes audio using Sarvam AI's Saaras:v4 model.
    Default mode is 'codemix' for natural Indian multilingual and Hinglish speech.
    Default language_code is 'hi-IN' (or user-anchored Indic code) to prevent Sarvam
    from erroneously detecting English and translating code-switched Indic words (e.g. 'Aaj' -> 'Today').
    """
    if not settings.SARVAM_API_KEY or not settings.SARVAM_API_KEY.strip():
        raise ValueError("SARVAM_API_KEY is not set. Please set it in cuboidal/engine/.env")

    # Anchor language_code to prevent auto-translation to English when code-mixing
    effective_lang = language_code if language_code and language_code != "unknown" else "hi-IN"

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
        "language_code": effective_lang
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


class SarvamRealtimeStream:
    """
    Manages a real-time streaming WebSocket connection to Sarvam AI's Realtime STT endpoint.
    Uses saaras:v4, 16kHz linear16 PCM, manual endpointing with flush for instant turn completion.
    """
    def __init__(
        self,
        model: str = "saaras:v4",
        language_code: str = "auto",
        mode: str = "codemix",
        sample_rate: int = 16000
    ):
        self.model = model
        self.language_code = language_code
        self.mode = mode
        self.sample_rate = sample_rate
        self.ws = None
        self.request_id = None
        self._connected = False

    async def connect(self) -> Dict[str, Any]:
        if not settings.SARVAM_API_KEY or not settings.SARVAM_API_KEY.strip():
            raise ValueError("SARVAM_API_KEY is not set.")

        query_params = (
            f"?model={self.model}"
            f"&sample_rate={self.sample_rate}"
            f"&language_code={self.language_code}"
            f"&endpointing=manual"
            f"&mode={self.mode}"
        )
        url = f"{SARVAM_REALTIME_WS_URL}{query_params}"
        headers = {"api-subscription-key": settings.SARVAM_API_KEY.strip()}

        self.ws = await ws_connect(url, additional_headers=headers)
        init_raw = await self.ws.recv()
        init_data = json.loads(init_raw)
        if init_data.get("event") == "session.begin":
            self.request_id = init_data.get("request_id")
            self._connected = True
        return init_data

    async def send_audio_chunk(self, pcm_bytes: bytes):
        if not self._connected or not self.ws:
            raise RuntimeError("WebSocket not connected to Sarvam")
        b64_audio = base64.b64encode(pcm_bytes).decode("ascii")
        await self.ws.send(json.dumps({"event": "audio_input", "audio": b64_audio}))

    async def flush(self):
        if not self._connected or not self.ws:
            return
        await self.ws.send(json.dumps({"event": "flush"}))

    async def receive_events(self) -> AsyncGenerator[Dict[str, Any], None]:
        """Yields server events: transcript.partial, transcript.final, error, etc."""
        if not self._connected or not self.ws:
            return
        try:
            async for raw in self.ws:
                data = json.loads(raw)
                yield data
        except Exception:
            pass

    async def close(self):
        self._connected = False
        if self.ws:
            try:
                await self.ws.send(json.dumps({"event": "end"}))
                await self.ws.close()
            except Exception:
                pass
            self.ws = None

