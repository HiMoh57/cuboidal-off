from typing import Optional, Dict, Any
import time
import json
import base64
import asyncio
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

import sentry_sdk
from engine.config import settings
from engine.speech.sarvam import transcribe_audio, SarvamRealtimeStream
from engine.llm.processor import clean_dictation, transform_edit
from engine.pipeline.cleaner import clean_disfluencies
from engine.pipeline.context import match_vocabulary, match_and_substitute_vocabulary
from engine.pipeline.macros import check_standalone_macro, expand_macros
from engine.native.injector import inject_text, capture_selection
from engine.db.supabase_logger import log_history, get_user_vocabulary, get_user_snippets
from engine.auth.security import get_current_user
from engine.security.rate_limiter import check_rate_limit, check_audio_size

sentry_dsn = settings.SENTRY_DSN or "https://8765f3f6e30bbbdb02471b3f0eb01931@o4512151427350528.ingest.us.sentry.io/4512249613451264"
if sentry_dsn:
    sentry_sdk.init(
        dsn=sentry_dsn,
        traces_sample_rate=1.0,
    )

app = FastAPI(title="Cuboidal V1 Core Engine")

@app.middleware("http")
async def add_process_time_header(request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time_ms = int((time.time() - start_time) * 1000)
    response.headers["X-Process-Time-Ms"] = str(process_time_ms)
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class InjectRequest(BaseModel):
    text: str

class TextProcessRequest(BaseModel):
    text: str
    selected_text: Optional[str] = None

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "version": "1.0.8",
        "service": "Cuboidal Engine"
    }

@app.get("/config-status")
async def config_status():
    return {
        "speech_configured": bool(settings.SARVAM_API_KEY.strip()),
        "llm_configured": bool(settings.GROQ_API_KEY.strip()),
    }

@app.post("/capture-selection")
async def get_selection():
    """Detects if user highlighted text in their active window."""
    selected_text = capture_selection()
    return {
        "has_selection": bool(selected_text.strip()),
        "selected_text": selected_text
    }

@app.post("/dictate")
async def handle_dictation(
    audio: UploadFile = File(...),
    user_id: Optional[str] = Form(None),
    language_code: Optional[str] = Form(None),
    vocabulary: Optional[str] = Form(None),
    snippets: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Decoupled 4-Stage Dictation Pipeline:
    1. Auth verification & Rate Limit Guardrail
    2. Acoustic Layer: Audio -> Sarvam Saaras:v4 (multilingual/codemix speech transcription)
    3. Stage 4 Path A: Standalone macro/snippet bypass check (bypasses LLM for instant paste)
    4. Stage 1: Deterministic disfluency & filler cleaner (preserves nouns & entities)
    5. Stage 2: Dynamic vocabulary context matching
    6. Stage 3: Sub-120 token Micro-LLM Formatter (Groq Qwen 2.5 with core invariants)
    7. Stage 4 Path B: In-line snippet & macro assembly
    8. Native Win32 Ctrl+V cursor injection
    """
    active_user_id = current_user.get("id") or user_id
    check_rate_limit(active_user_id or "client")

    if not audio:
        raise HTTPException(status_code=400, detail="No audio file provided")

    # Resolve user's custom dictionary terms
    vocab_list: list[str] = []
    if vocabulary:
        try:
            parsed = json.loads(vocabulary)
            if isinstance(parsed, list):
                vocab_list = [str(w).strip() for w in parsed if str(w).strip()]
        except Exception:
            pass

    if not vocab_list and active_user_id:
        try:
            vocab_list = await get_user_vocabulary(active_user_id)
        except Exception:
            pass

    # Resolve optional snippets/macros map
    snippets_map: dict[str, str] = {}
    if snippets:
        try:
            parsed_snippets = json.loads(snippets)
            if isinstance(parsed_snippets, dict):
                snippets_map = {str(k).strip(): str(v).strip() for k, v in parsed_snippets.items()}
        except Exception:
            pass

    if not snippets_map and active_user_id:
        try:
            snippets_map = await get_user_snippets(active_user_id)
        except Exception:
            pass

    start_t = time.time()
    try:
        audio_bytes = await audio.read()
        check_audio_size(len(audio_bytes))

        # Target language defaults to 'unknown' to enable automatic 22-language detection
        # Server-side safety: Legacy desktop builds sent a hardcoded "hi-IN" by default.
        # We map "hi-IN" to "unknown" so Sarvam accurately auto-detects English, Marathi, Kannada, Tamil, Hindi, etc.
        target_lang = language_code if language_code and language_code not in ("auto", "unknown", "hi-IN") else "unknown"

        stt_start = time.time()
        raw_text, detected_lang = await transcribe_audio(
            audio_bytes, 
            filename=audio.filename or "recording.webm",
            language_code=target_lang
        )
        stt_duration_ms = int((time.time() - stt_start) * 1000)
        print(f"[Cuboidal Pipeline] Acoustic STT Raw: '{raw_text}' (Detected Lang: {detected_lang})")

        if not raw_text or not raw_text.strip():
            return {
                "success": False,
                "message": "No speech detected",
                "raw_text": "",
                "final_text": ""
            }

        # Stage 4 (Path A): Standalone Macro Bypass (<30ms roundtrip)
        standalone = check_standalone_macro(raw_text, snippets=snippets_map)
        if standalone:
            final_text = standalone
            llm_duration_ms = 0
        else:
            # Stage 1: Deterministic Disfluency Cleaner
            clean_text = clean_disfluencies(raw_text)

            # Stage 2: Targeted Context & Fuzzy Vocabulary Matcher with Pre-substitution
            clean_text, matched_vocab = match_and_substitute_vocabulary(clean_text, vocab_list)

            # Stage 3: High-Speed Micro-Prompt LLM Formatter with Script Lock
            llm_start = time.time()
            polished_text = await clean_dictation(clean_text, matched_vocabulary=matched_vocab, language_code=detected_lang)
            llm_duration_ms = int((time.time() - llm_start) * 1000)

            # Stage 4 (Path B): In-Line Snippet & Macro Assembly
            final_text = expand_macros(polished_text, snippets=snippets_map)

        print(f"[Cuboidal Pipeline] Polished Final: '{final_text}'")
        injected = inject_text(final_text)

        duration_ms = int((time.time() - start_t) * 1000)

        if active_user_id:
            sentry_sdk.set_user({"id": active_user_id})
        sentry_sdk.set_measurement("stt_duration_ms", stt_duration_ms, unit="millisecond")
        sentry_sdk.set_measurement("llm_duration_ms", llm_duration_ms, unit="millisecond")
        sentry_sdk.set_measurement("total_duration_ms", duration_ms, unit="millisecond")

        # Async real-time log to Supabase
        try:
            await log_history(
                mode="dictate", 
                text=final_text, 
                original_text=raw_text, 
                duration_ms=duration_ms, 
                user_id=active_user_id
            )
        except Exception as log_err:
            print(f"[Cuboidal DB] History log error: {log_err}")

        return {
            "success": True,
            "raw_text": raw_text,
            "final_text": final_text,
            "injected": injected,
            "metrics": {
                "total_duration_ms": duration_ms,
                "stt_duration_ms": stt_duration_ms,
                "llm_duration_ms": llm_duration_ms,
                "audio_bytes": len(audio_bytes),
                "word_count": len(final_text.split())
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        err_msg = str(e)
        print(f"[Cuboidal Dictate] Error: {err_msg}")
        sentry_sdk.capture_exception(e)
        if "exceeds the maximum limit" in err_msg.lower():
            raise HTTPException(status_code=422, detail="Audio duration exceeds limits and segmentation was unavailable.")
        raise HTTPException(status_code=500, detail=f"Dictation processing failed: {err_msg}")

@app.post("/edit")
async def handle_edit(
    audio: UploadFile = File(...),
    selected_text: str = Form(...),
    user_id: Optional[str] = Form(None),
    language_code: Optional[str] = Form(None),
    vocabulary: Optional[str] = Form(None),
    snippets: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Edit Layer Pipeline:
    1. Auth verification & Rate Limit Guardrail
    2. Audio -> Sarvam Saaras:v4 (transcribe user's transformation instruction)
    3. Stage 1: Disfluency cleanup on voice instruction
    4. Stage 2: Match vocabulary across selected text and instruction
    5. Stage 3: Selected Text + Clean Instruction -> Groq Qwen transformation
    6. Stage 4: In-line Macro/Snippet assembly if applicable
    7. Injection -> Native Ctrl+V in-place replacement
    """
    active_user_id = current_user.get("id") or user_id
    check_rate_limit(active_user_id or "client")

    if not audio:
        raise HTTPException(status_code=400, detail="No audio file provided")

    vocab_list: list[str] = []
    if vocabulary:
        try:
            parsed = json.loads(vocabulary)
            if isinstance(parsed, list):
                vocab_list = [str(w).strip() for w in parsed if str(w).strip()]
        except Exception:
            pass

    if not vocab_list and active_user_id:
        try:
            vocab_list = await get_user_vocabulary(active_user_id)
        except Exception:
            pass

    snippets_map: dict[str, str] = {}
    if snippets:
        try:
            parsed_snippets = json.loads(snippets)
            if isinstance(parsed_snippets, dict):
                snippets_map = {str(k).strip(): str(v).strip() for k, v in parsed_snippets.items()}
        except Exception:
            pass

    start_t = time.time()
    try:
        audio_bytes = await audio.read()
        check_audio_size(len(audio_bytes))

        # Server-side safety: Legacy desktop builds sent a hardcoded "hi-IN" by default.
        # We map "hi-IN" to "unknown" so Sarvam accurately auto-detects English, Marathi, Kannada, Tamil, Hindi, etc.
        target_lang = language_code if language_code and language_code not in ("auto", "unknown", "hi-IN") else "unknown"

        stt_start = time.time()
        instruction, detected_lang = await transcribe_audio(
            audio_bytes, 
            filename=audio.filename or "recording.webm",
            language_code=target_lang
        )
        stt_duration_ms = int((time.time() - stt_start) * 1000)

        if not instruction or not instruction.strip():
            return {
                "success": False,
                "message": "No instruction detected",
                "instruction": "",
                "transformed_text": ""
            }

        # Stage 1: Clean disfluencies from spoken instruction
        clean_instruction = clean_disfluencies(instruction)

        # Stage 2: Match & substitute vocabulary
        clean_instruction, matched_vocab = match_and_substitute_vocabulary(clean_instruction, vocab_list)

        # Stage 3: LLM Edit Transformation
        llm_start = time.time()
        transformed_text = await transform_edit(selected_text, clean_instruction, vocabulary=matched_vocab)
        llm_duration_ms = int((time.time() - llm_start) * 1000)

        # Stage 4: Expand macros if applicable
        final_text = expand_macros(transformed_text, snippets=snippets_map)

        injected = inject_text(final_text)

        duration_ms = int((time.time() - start_t) * 1000)

        if active_user_id:
            sentry_sdk.set_user({"id": active_user_id})
        sentry_sdk.set_measurement("stt_duration_ms", stt_duration_ms, unit="millisecond")
        sentry_sdk.set_measurement("llm_duration_ms", llm_duration_ms, unit="millisecond")
        sentry_sdk.set_measurement("total_duration_ms", duration_ms, unit="millisecond")

        # Async real-time log to Supabase
        try:
            await log_history(
                mode="edit",
                text=final_text,
                original_text=selected_text,
                instruction=instruction,
                duration_ms=duration_ms,
                user_id=active_user_id
            )
        except Exception as log_err:
            print(f"[Cuboidal DB] Edit history log error: {log_err}")

        return {
            "success": True,
            "instruction": instruction,
            "transformed_text": final_text,
            "injected": injected,
            "metrics": {
                "total_duration_ms": duration_ms,
                "stt_duration_ms": stt_duration_ms,
                "llm_duration_ms": llm_duration_ms,
                "audio_bytes": len(audio_bytes)
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        err_msg = str(e)
        print(f"[Cuboidal Edit] Error: {err_msg}")
        sentry_sdk.capture_exception(e)
        if "exceeds the maximum limit" in err_msg.lower():
            raise HTTPException(status_code=422, detail="Audio duration exceeds limits and segmentation was unavailable.")
        raise HTTPException(status_code=500, detail=f"Edit processing failed: {err_msg}")

@app.post("/inject")
async def trigger_inject(req: InjectRequest):
    success = inject_text(req.text)
    return {"success": success}


@app.websocket("/ws/dictate")
async def websocket_dictate(websocket: WebSocket):
    """
    Real-time streaming WebSocket endpoint for dictation:
    1. Connects to Sarvam's realtime streaming STT (saaras:v4, 16kHz linear16 PCM, manual flush).
    2. Receives client audio chunks (base64 PCM) and pushes to Sarvam.
    3. Forwards live interim transcripts (transcript.partial) to client.
    4. On flush, receives final transcript, executes 4-stage pipeline, and emits final polished text.
    """
    await websocket.accept()
    sarvam_stream: Optional[SarvamRealtimeStream] = None
    receive_task: Optional[asyncio.Task] = None
    final_transcript_event = asyncio.Event()
    final_raw_holder = {"text": "", "error": None}

    session_config = {
        "user_id": None,
        "vocabulary": [],
        "snippets": {},
        "language_code": "unknown"
    }

    async def forward_sarvam_events():
        nonlocal sarvam_stream
        try:
            async for event in sarvam_stream.receive_events():
                event_type = event.get("event")
                if event_type == "transcript.partial":
                    await websocket.send_json({
                        "type": "partial",
                        "text": event.get("text", "")
                    })
                elif event_type == "transcript.final":
                    final_raw_holder["text"] = event.get("text", "")
                    final_raw_holder["language_code"] = event.get("language_code")
                    final_transcript_event.set()
                elif event_type == "error":
                    final_raw_holder["error"] = event.get("message", "Sarvam streaming error")
                    await websocket.send_json({
                        "type": "error",
                        "code": event.get("code"),
                        "message": event.get("message")
                    })
                    final_transcript_event.set()
        except Exception as e:
            final_raw_holder["error"] = str(e)
            final_transcript_event.set()

    try:
        while True:
            raw_msg = await websocket.receive_text()
            msg = json.loads(raw_msg)
            msg_type = msg.get("type")

            if msg_type == "start":
                session_config["user_id"] = msg.get("user_id")
                session_config["vocabulary"] = msg.get("vocabulary", [])
                session_config["snippets"] = msg.get("snippets", {})
                session_config["language_code"] = msg.get("language_code", "unknown")

                sarvam_stream = SarvamRealtimeStream(
                    model="saaras:v4",
                    language_code=session_config["language_code"],
                    mode="codemix",
                    sample_rate=16000
                )
                await sarvam_stream.connect()
                receive_task = asyncio.create_task(forward_sarvam_events())
                await websocket.send_json({
                    "type": "ready",
                    "request_id": sarvam_stream.request_id
                })

            elif msg_type == "audio":
                if not sarvam_stream:
                    sarvam_stream = SarvamRealtimeStream(
                        model="saaras:v4",
                        language_code=session_config["language_code"],
                        mode="codemix",
                        sample_rate=16000
                    )
                    await sarvam_stream.connect()
                    receive_task = asyncio.create_task(forward_sarvam_events())

                b64_data = msg.get("data", "")
                if b64_data:
                    pcm_bytes = base64.b64decode(b64_data)
                    await sarvam_stream.send_audio_chunk(pcm_bytes)

            elif msg_type == "flush":
                if sarvam_stream:
                    await sarvam_stream.flush()
                    try:
                        await asyncio.wait_for(final_transcript_event.wait(), timeout=6.0)
                    except asyncio.TimeoutError:
                        pass

                    raw_text = final_raw_holder["text"]
                    if not raw_text.strip():
                        await websocket.send_json({
                            "type": "final",
                            "success": False,
                            "text": "",
                            "message": "No speech detected"
                        })
                        continue

                    # Execute Decoupled 4-Stage Voice Pipeline
                    standalone_match = check_standalone_macro(raw_text, session_config["snippets"])
                    if standalone_match:
                        final_text = standalone_match
                    else:
                        cleaned = clean_disfluencies(raw_text)
                        cleaned, matched_vocab = match_and_substitute_vocabulary(cleaned, session_config["vocabulary"])
                        effective_lang = final_raw_holder.get("language_code") or session_config["language_code"]
                        polished = await clean_dictation(cleaned, matched_vocabulary=matched_vocab, language_code=effective_lang)
                        final_text = expand_macros(polished, session_config["snippets"])

                    injected = inject_text(final_text)

                    asyncio.create_task(log_history(
                        mode="dictate",
                        text=final_text,
                        original_text=raw_text,
                        user_id=session_config["user_id"]
                    ))

                    await websocket.send_json({
                        "type": "final",
                        "success": True,
                        "text": final_text,
                        "raw_transcript": raw_text,
                        "injected": injected
                    })

                    final_transcript_event.clear()
                    final_raw_holder["text"] = ""
                    final_raw_holder["error"] = None

            elif msg_type == "end":
                break

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"[Cuboidal WebSocket] Error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
    finally:
        if receive_task:
            receive_task.cancel()
        if sarvam_stream:
            await sarvam_stream.close()


if __name__ == "__main__":
    uvicorn.run("engine.main:app", host=settings.HOST, port=settings.PORT, reload=True)
