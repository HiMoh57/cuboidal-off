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
from engine.native.injector import inject_text, capture_selection
from engine.db.supabase_logger import log_history, get_user_vocabulary
from engine.auth.security import get_current_user
from engine.security.rate_limiter import check_rate_limit, check_audio_size

if settings.SENTRY_DSN:
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        traces_sample_rate=1.0,
    )

app = FastAPI(title="Cuboidal V1 Core Engine")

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
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Universal Dictation Pipeline:
    1. Auth verification & Rate Limit Guardrail
    2. Audio -> Sarvam Saaras:v4 (multilingual/codemix speech transcription)
    3. Custom Vocabulary -> Prioritized and injected into LLM prompt
    4. Raw Text -> Groq Qwen (filler removal, punctuation, auto-list formatting, custom word preservation)
    5. Injection -> Native Ctrl+V instant injection into active cursor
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

    start_t = time.time()
    try:
        audio_bytes = await audio.read()
        check_audio_size(len(audio_bytes))

        raw_text = await transcribe_audio(audio_bytes, filename=audio.filename or "recording.webm")

        if not raw_text or not raw_text.strip():
            return {
                "success": False,
                "message": "No speech detected",
                "raw_text": "",
                "final_text": ""
            }

        final_text = await clean_dictation(raw_text, vocabulary=vocab_list)
        injected = inject_text(final_text)

        duration_ms = int((time.time() - start_t) * 1000)

        # Async real-time log to Supabase
        try:
            await log_history(mode="dictate", text=final_text, duration_ms=duration_ms, user_id=active_user_id)
        except Exception as log_err:
            print(f"[Cuboidal DB] History log error: {log_err}")

        return {
            "success": True,
            "raw_text": raw_text,
            "final_text": final_text,
            "injected": injected
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Cuboidal Dictate] Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/edit")
async def handle_edit(
    audio: UploadFile = File(...),
    selected_text: str = Form(...),
    user_id: Optional[str] = Form(None),
    vocabulary: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(get_current_user)
):
    """
    Edit Layer Pipeline:
    1. Auth verification & Rate Limit Guardrail
    2. Audio -> Sarvam Saaras:v4 (transcribe user's transformation instruction)
    3. Selected Text + Instruction + Custom Vocabulary -> Groq Qwen / Sarvam Mayura translation
    4. Injection -> Native Ctrl+V in-place replacement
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

    start_t = time.time()
    try:
        audio_bytes = await audio.read()
        check_audio_size(len(audio_bytes))

        instruction = await transcribe_audio(audio_bytes, filename=audio.filename or "recording.webm")

        if not instruction or not instruction.strip():
            return {
                "success": False,
                "message": "No instruction detected",
                "instruction": "",
                "transformed_text": ""
            }

        transformed_text = await transform_edit(selected_text, instruction, vocabulary=vocab_list)
        injected = inject_text(transformed_text)

        duration_ms = int((time.time() - start_t) * 1000)

        # Async real-time log to Supabase
        try:
            await log_history(
                mode="edit",
                text=transformed_text,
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
            "transformed_text": transformed_text,
            "injected": injected
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Cuboidal Edit] Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/inject")
async def trigger_inject(req: InjectRequest):
    success = inject_text(req.text)
    return {"success": success}

if __name__ == "__main__":
    uvicorn.run("engine.main:app", host=settings.HOST, port=settings.PORT, reload=True)
