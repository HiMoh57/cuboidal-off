import io
import os
import json
import base64
import asyncio
import subprocess
import shutil
from typing import Tuple, Optional, Dict, Any, AsyncGenerator, List
import httpx
from websockets.asyncio.client import connect as ws_connect
from engine.config import settings

# Initialize FFmpeg & PyDub for pause-aware audio segmentation
FFMPEG_PATH: Optional[str] = None
try:
    import imageio_ffmpeg
    FFMPEG_PATH = imageio_ffmpeg.get_ffmpeg_exe()
    os.environ["PATH"] += os.pathsep + os.path.dirname(FFMPEG_PATH)
except Exception:
    FFMPEG_PATH = shutil.which("ffmpeg")

HAS_AUDIO_SEGMENTATION = False
try:
    from pydub import AudioSegment
    from pydub.silence import detect_silence
    if FFMPEG_PATH:
        AudioSegment.converter = FFMPEG_PATH
    HAS_AUDIO_SEGMENTATION = True
except Exception:
    HAS_AUDIO_SEGMENTATION = False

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


def load_audio_segment(audio_bytes: bytes, filename: str = "audio.webm") -> Optional["AudioSegment"]:
    """
    Robustly decodes audio bytes (WebM, WAV, MP3, etc.) into a pydub AudioSegment.
    Uses Python's standard wave library for WAV, or invokes ffmpeg pipe for WebM/Opus.
    Does NOT depend on ffprobe being present in the system.
    """
    if not HAS_AUDIO_SEGMENTATION:
        return None

    # Fast path for WAV: standard wave library
    if filename.endswith(".wav") or audio_bytes.startswith(b"RIFF"):
        try:
            return AudioSegment.from_wav(io.BytesIO(audio_bytes))
        except Exception:
            pass

    # Pipe conversion for WebM / Opus or any other audio format via FFmpeg
    if FFMPEG_PATH:
        try:
            proc = subprocess.Popen(
                [FFMPEG_PATH, "-y", "-i", "pipe:0", "-f", "wav", "pipe:1"],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE
            )
            out, _ = proc.communicate(input=audio_bytes, timeout=20)
            if proc.returncode == 0 and out:
                return AudioSegment.from_wav(io.BytesIO(out))
        except Exception as e:
            print(f"[Cuboidal Audio] FFmpeg pipe decode error: {e}")

    # Fallback to standard pydub from_file
    try:
        return AudioSegment.from_file(io.BytesIO(audio_bytes))
    except Exception:
        return None


def split_audio_into_chunks(
    audio: "AudioSegment",
    min_chunk_ms: int = 16000,
    max_chunk_ms: int = 24000,
    silence_thresh_offset: float = 14.0,
    overlap_ms: int = 600
) -> List["AudioSegment"]:
    """
    Splits an audio segment into chunks of at most max_chunk_ms (e.g. 24s).
    Searches for natural silence pauses in [min_chunk_ms, max_chunk_ms].
    If no pause is found (continuous speech), cuts at the quietest 200ms slice with overlap.
    Guarantees no chunk exceeds 24 seconds to stay safely within Sarvam's 30-second cap.
    """
    total_ms = len(audio)
    if total_ms <= max_chunk_ms + 1000:
        return [audio]

    chunks = []
    cursor = 0
    silence_thresh = max(-50.0, min(-25.0, (audio.dBFS or -20.0) - silence_thresh_offset))

    while total_ms - cursor > max_chunk_ms:
        window_start = cursor + min_chunk_ms
        window_end = min(total_ms, cursor + max_chunk_ms)
        search_window = audio[window_start:window_end]

        silence_intervals = []
        try:
            silence_intervals = detect_silence(
                search_window,
                min_silence_len=200,
                silence_thresh=silence_thresh
            )
        except Exception:
            pass

        cut_point = None
        has_clean_pause = False

        if silence_intervals:
            # Pick the longest silence interval or one closest to center
            best_interval = max(silence_intervals, key=lambda iv: iv[1] - iv[0])
            silence_center = (best_interval[0] + best_interval[1]) // 2
            cut_point = window_start + silence_center
            has_clean_pause = True
        else:
            # Fallback: find the quietest 200ms slice in the search window
            min_rms = float("inf")
            best_offset = (window_end - window_start) // 2
            step = 100
            for offset in range(0, max(1, len(search_window) - 200), step):
                slice_rms = search_window[offset:offset + 200].rms
                if slice_rms < min_rms:
                    min_rms = slice_rms
                    best_offset = offset + 100
            cut_point = window_start + best_offset

        chunk = audio[cursor:cut_point]
        chunks.append(chunk)

        if has_clean_pause:
            cursor = cut_point
        else:
            cursor = max(cursor + min_chunk_ms, cut_point - overlap_ms)

    if cursor < total_ms:
        chunks.append(audio[cursor:])

    return chunks


async def _transcribe_single_clip(
    audio_bytes: bytes,
    filename: str = "audio.webm",
    model: str = "saaras:v4",
    mode: str = "codemix",
    language_code: str = "unknown"
) -> Tuple[str, str]:
    """Internal helper to transcribe a single audio clip (<= 30s) via Sarvam REST STT."""
    if not settings.SARVAM_API_KEY or not settings.SARVAM_API_KEY.strip():
        raise ValueError("SARVAM_API_KEY is not set. Please set it in cuboidal/engine/.env")

    # When language_code is 'unknown' or empty, Sarvam auto-detects across all 23 languages
    effective_lang = language_code if language_code and language_code != "auto" else "unknown"

    headers = {
        "api-subscription-key": settings.SARVAM_API_KEY.strip()
    }

    content_type = "audio/wav" if filename.endswith(".wav") else "audio/webm"
    files = {
        "file": (filename, audio_bytes, content_type)
    }
    data = {
        "model": model,
        "mode": mode,
        "language_code": effective_lang
    }

    async with httpx.AsyncClient(timeout=35.0) as client:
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
        transcript = (result.get("transcript") or result.get("text") or "").strip()
        detected_lang = result.get("language_code") or effective_lang
        return transcript, detected_lang


async def transcribe_audio(
    audio_bytes: bytes, 
    filename: str = "audio.webm",
    model: str = "saaras:v4",
    mode: str = "codemix",
    language_code: str = "unknown"
) -> Tuple[str, str]:
    """
    Transcribes audio using Sarvam AI's Saaras:v4 model with pause-aware audio segmentation.
    - If audio <= 25s: Direct fast-path to Sarvam REST STT.
    - If audio > 25s: Slices audio at natural pauses into <= 24s chunks and transcribes in parallel.
    - Language code defaults to 'unknown' to enable automatic language detection across all 22 scheduled Indian languages + English.
    Returns: (transcript: str, detected_language: str)
    """
    if not settings.SARVAM_API_KEY or not settings.SARVAM_API_KEY.strip():
        raise ValueError("SARVAM_API_KEY is not set. Please set it in cuboidal/engine/.env")

    effective_lang = language_code if language_code and language_code != "auto" else "unknown"

    # Audio Segmentation Path
    if HAS_AUDIO_SEGMENTATION:
        try:
            audio_segment = load_audio_segment(audio_bytes, filename=filename)
            if audio_segment is not None:
                duration_ms = len(audio_segment)

                # Fast-path for short clips <= 25 seconds
                if duration_ms <= 25000:
                    return await _transcribe_single_clip(
                        audio_bytes=audio_bytes,
                        filename=filename,
                        model=model,
                        mode=mode,
                        language_code=effective_lang
                    )

                # Segmentation for long clips > 25 seconds
                chunks = split_audio_into_chunks(audio_segment, min_chunk_ms=16000, max_chunk_ms=24000)
                print(f"[Cuboidal Audio] Clip duration {duration_ms/1000.0:.1f}s > 25s limit. Split into {len(chunks)} pause-aware chunks.")

                async def process_chunk(chunk_segment: "AudioSegment", idx: int) -> Tuple[str, str]:
                    wav_io = io.BytesIO()
                    chunk_segment.set_frame_rate(16000).set_channels(1).export(wav_io, format="wav")
                    return await _transcribe_single_clip(
                        audio_bytes=wav_io.getvalue(),
                        filename=f"chunk_{idx}.wav",
                        model=model,
                        mode=mode,
                        language_code=effective_lang
                    )

                chunk_results = await asyncio.gather(*[
                    process_chunk(chunk, i) for i, chunk in enumerate(chunks)
                ])

                combined_transcript = " ".join(t[0].strip() for t in chunk_results if t[0].strip())
                detected_lang = effective_lang
                for _, chunk_lang in chunk_results:
                    if chunk_lang and chunk_lang != "unknown":
                        detected_lang = chunk_lang
                        break

                return combined_transcript.strip(), detected_lang

        except Exception as seg_err:
            print(f"[Cuboidal Audio] Audio segmentation error: {seg_err}")

    # Fallback to direct clip transcription if segmentation unavailable or errored
    return await _transcribe_single_clip(
        audio_bytes=audio_bytes,
        filename=filename,
        model=model,
        mode=mode,
        language_code=effective_lang
    )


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
