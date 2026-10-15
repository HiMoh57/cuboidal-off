import time
from typing import Dict, List
from fastapi import HTTPException, status, Request

# In-memory sliding window: identifier -> list of request timestamps
_REQUEST_HISTORY: Dict[str, List[float]] = {}
MAX_REQUESTS_PER_MINUTE = 25
WINDOW_SECONDS = 60.0
MAX_AUDIO_BYTES = 15 * 1024 * 1024  # 15 MB cap (~3 minutes of uncompressed audio)

def check_rate_limit(identifier: str) -> None:
    """
    Enforces a strict sliding window rate limit per user / client.
    Protects Sarvam AI and Groq credits from abuse, bots, or accidental loops.
    """
    if not identifier:
        identifier = "anonymous"

    now = time.time()
    timestamps = _REQUEST_HISTORY.get(identifier, [])

    # Filter out timestamps older than the window
    valid_timestamps = [t for t in timestamps if now - t < WINDOW_SECONDS]

    if len(valid_timestamps) >= MAX_REQUESTS_PER_MINUTE:
        retry_after = int(WINDOW_SECONDS - (now - valid_timestamps[0]))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Voice rate limit reached ({MAX_REQUESTS_PER_MINUTE} requests/min). Please wait {max(1, retry_after)}s before dictating.",
            headers={"Retry-After": str(max(1, retry_after))}
        )

    # Record current request
    valid_timestamps.append(now)
    _REQUEST_HISTORY[identifier] = valid_timestamps

def check_audio_size(file_bytes_len: int) -> None:
    """
    Rejects oversized audio payloads to prevent credit draining.
    """
    if file_bytes_len > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=getattr(status, "HTTP_413_CONTENT_TOO_LARGE", 413),
            detail="Audio recording exceeds the maximum allowable limit (15MB / ~2 minutes). Please dictate in shorter segments."
        )
