import os
from pathlib import Path
from dotenv import load_dotenv

# Search for .env in current engine dir, then parent cuboidal dir
env_path_engine = Path(__file__).resolve().parent / ".env"
env_path_root = Path(__file__).resolve().parent.parent / ".env"

if env_path_engine.exists():
    load_dotenv(dotenv_path=env_path_engine)
elif env_path_root.exists():
    load_dotenv(dotenv_path=env_path_root)
else:
    load_dotenv()

class Settings:
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8420"))
    SARVAM_API_KEY: str = os.getenv("SARVAM_API_KEY", "")
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_ANON_KEY: str = os.getenv("SUPABASE_ANON_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    SENTRY_DSN: str = os.getenv("SENTRY_DSN", "")
    POSTHOG_KEY: str = os.getenv("POSTHOG_KEY", "")
    POSTHOG_HOST: str = os.getenv("POSTHOG_HOST", "https://us.i.posthog.com")

settings = Settings()

