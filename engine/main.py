from typing import Optional, Dict, Any
import time
import json
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

import sentry_sdk
from engine.config import settings
from engine.speech.sarvam import transcribe_audio
from engine.llm.processor import clean_dictation, transform_edit
from engine.pipeline.cleaner import clean_disfluencies
from engine.pipeline.context import match_vocabulary
from engine.pipeline.macros import check_standalone_macro, expand_macros
from engine.native.injector import inject_text, capture_selection
from engine.db.supabase_logger import log_history, get_user_vocabulary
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
        "version": "1.0.0",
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

    start_t = time.time()
    try:
        audio_bytes = await audio.read()
        check_audio_size(len(audio_bytes))

        stt_start = time.time()
        raw_text = await transcribe_audio(audio_bytes, filename=audio.filename or "recording.webm")
        stt_duration_ms = int((time.time() - stt_start) * 1000)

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

            # Stage 2: Targeted Context & Vocabulary Matcher
            matched_vocab = match_vocabulary(clean_text, vocab_list)

            # Stage 3: High-Speed Micro-Prompt LLM Formatter
            llm_start = time.time()
            polished_text = await clean_dictation(clean_text, matched_vocabulary=matched_vocab)
            llm_duration_ms = int((time.time() - llm_start) * 1000)

            # Stage 4 (Path B): In-Line Snippet & Macro Assembly
            final_text = expand_macros(polished_text, snippets=snippets_map)

        injected = inject_text(final_text)

        duration_ms = int((time.time() - start_t) * 1000)

        if active_user_id:
            sentry_sdk.set_user({"id": active_user_id})
        sentry_sdk.set_measurement("stt_duration_ms", stt_duration_ms, unit="millisecond")
        sentry_sdk.set_measurement("llm_duration_ms", llm_duration_ms, unit="millisecond")
        sentry_sdk.set_measurement("total_duration_ms", duration_ms, unit="millisecond")

        # Async real-time log to Supabase
        try:
            await log_history(mode="dictate", text=final_text, duration_ms=duration_ms, user_id=active_user_id)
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
        print(f"[Cuboidal Dictate] Error: {e}")
        sentry_sdk.capture_exception(e)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/edit")
async def handle_edit(
    audio: UploadFile = File(...),
    selected_text: str = Form(...),
    user_id: Optional[str] = Form(None),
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

        stt_start = time.time()
        instruction = await transcribe_audio(audio_bytes, filename=audio.filename or "recording.webm")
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

        # Stage 2: Match vocabulary
        matched_vocab = match_vocabulary(f"{selected_text} {clean_instruction}", vocab_list)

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
        print(f"[Cuboidal Edit] Error: {e}")
        sentry_sdk.capture_exception(e)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/inject")
async def trigger_inject(req: InjectRequest):
    success = inject_text(req.text)
    return {"success": success}

if __name__ == "__main__":
    uvicorn.run("engine.main:app", host=settings.HOST, port=settings.PORT, reload=True)
