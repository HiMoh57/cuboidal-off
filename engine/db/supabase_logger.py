import httpx
from engine.config import settings

async def log_history(
    mode: str, 
    text: str, 
    original_text: str = "", 
    instruction: str = "", 
    duration_ms: int = 0,
    user_id: str = None
):
    """
    Records completed dictations & edits to Supabase in real-time.
    Triggers Supabase Realtime WebSocket broadcast to all connected Dashboard clients.
    """
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        return

    url = f"{settings.SUPABASE_URL.rstrip('/')}/rest/v1/dictation_history"
    headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
    }

    word_count = len(text.split()) if text else 0
    payload = {
        "user_id": user_id,
        "mode": mode,
        "text": text,
        "original_text": original_text or None,
        "instruction": instruction or None,
        "word_count": word_count,
        "duration_ms": duration_ms
    }

    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            res = await client.post(url, headers=headers, json=payload)
            if res.status_code not in (200, 201, 204):
                print(f"[Supabase Log] Note: {res.status_code} - {res.text}")
    except Exception as e:
        print(f"[Supabase Log] Warning: unable to sync history: {e}")

_vocab_cache: dict = {}
_snippets_cache: dict = {}

async def get_user_vocabulary(user_id: str) -> list:
    """
    Fetches custom vocabulary terms for a user from Supabase.
    Includes 60-second in-memory TTL cache to minimize database roundtrips during rapid dictations.
    """
    import time
    if not user_id or not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        return []

    now = time.time()
    if user_id in _vocab_cache:
        cached_time, cached_vocab = _vocab_cache[user_id]
        if now - cached_time < 60:
            return cached_vocab

    url = f"{settings.SUPABASE_URL.rstrip('/')}/rest/v1/custom_vocabulary?user_id=eq.{user_id}&select=word"
    headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
    }
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            res = await client.get(url, headers=headers)
            if res.status_code == 200:
                data = res.json()
                words = [row["word"].strip() for row in data if row.get("word")]
                _vocab_cache[user_id] = (now, words)
                return words
    except Exception as e:
        print(f"[Supabase Vocab] Fetch error: {e}")
    return []

async def get_user_snippets(user_id: str) -> dict:
    """
    Fetches custom blocks & snippets for a user from Supabase.
    Includes 60-second in-memory TTL cache to minimize database roundtrips.
    Returns {trigger: content}.
    """
    import time
    if not user_id or not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        return {}

    now = time.time()
    if user_id in _snippets_cache:
        cached_time, cached_snippets = _snippets_cache[user_id]
        if now - cached_time < 60:
            return cached_snippets

    url = f"{settings.SUPABASE_URL.rstrip('/')}/rest/v1/user_blocks?user_id=eq.{user_id}&select=trigger,content"
    headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
    }
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            res = await client.get(url, headers=headers)
            if res.status_code == 200:
                data = res.json()
                snippets = {
                    row["trigger"].strip(): row["content"].strip()
                    for row in data
                    if row.get("trigger") and row.get("content")
                }
                _snippets_cache[user_id] = (now, snippets)
                return snippets
    except Exception as e:
        print(f"[Supabase Snippets] Fetch error: {e}")
    return {}

