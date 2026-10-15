import time
from typing import Optional, Dict, Any
import httpx
from fastapi import Header, HTTPException, status
from engine.config import settings

# In-memory cache for verified tokens: token -> (user_dict, expires_at_timestamp)
# Caches verified tokens for 5 minutes so repeat dictations take < 1ms
_TOKEN_CACHE: Dict[str, tuple[Dict[str, Any], float]] = {}
CACHE_TTL_SECONDS = 300

async def verify_supabase_jwt(token: str) -> Dict[str, Any]:
    """
    Verifies a Supabase JWT token against the live Supabase Auth API.
    Returns user details dictionary or raises HTTPException(401).
    """
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token. Please sign in."
        )

    # Check local cache first
    now = time.time()
    if token in _TOKEN_CACHE:
        cached_user, expires_at = _TOKEN_CACHE[token]
        if now < expires_at:
            return cached_user
        else:
            del _TOKEN_CACHE[token]

    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        # If Supabase not configured in dev, allow fallback
        return {"id": "dev_user", "email": "dev@cuboidal.ai"}

    url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/user"
    headers = {
        "apikey": settings.SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {token}"
    }

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            res = await client.get(url, headers=headers)
            if res.status_code == 200:
                user_data = res.json()
                _TOKEN_CACHE[token] = (user_data, now + CACHE_TTL_SECONDS)
                return user_data
            else:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid or expired session. Please re-authenticate."
                )
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Auth Security] Network error verifying token: {e}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication verification service temporarily unreachable."
        )

async def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    """
    FastAPI dependency that extracts and validates the Bearer token.
    """
    if not authorization:
        # For local dev testing or initial handshake
        return {"id": None, "email": None}

    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header format. Expected 'Bearer <token>'."
        )

    token = parts[1]
    return await verify_supabase_jwt(token)
