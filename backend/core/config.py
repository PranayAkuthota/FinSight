import os
from typing import List, Tuple

DEFAULT_CORS_ORIGINS = (
    "http://localhost:3000,"
    "http://127.0.0.1:3000,"
    "http://localhost:5173,"
    "http://127.0.0.1:5173"
)

PLACEHOLDER_KEYS = {"", "your-api-key-here", "sk-your-key-here", "changeme"}

DEV_FALLBACK_JWT_SECRET = "finsight-dev-only-secret-change-in-production"
ACCESS_TOKEN_TTL_SECONDS = int(os.getenv("ACCESS_TOKEN_TTL_SECONDS", str(60 * 60 * 24 * 7)))

DEMO_USER_EMAIL = os.getenv("DEMO_USER_EMAIL", "demo@finsight.ai").strip().lower()
DEMO_USER_NAME = "Alex Rivera"
DEMO_USER_PASSWORD = os.getenv("DEMO_USER_PASSWORD", "FinSightDemo!2026")


def get_jwt_secret() -> str:
    return (os.getenv("JWT_SECRET_KEY") or "").strip() or DEV_FALLBACK_JWT_SECRET


def is_using_default_jwt_secret() -> bool:
    return not bool((os.getenv("JWT_SECRET_KEY") or "").strip())


def get_cors_config(raw_origins: str = None) -> Tuple[List[str], bool]:
    """
    Parse CORS_ORIGINS and ensure allow_credentials is never paired with wildcard '*'.
    """
    value = raw_origins if raw_origins is not None else os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    origins = [origin.strip() for origin in value.split(",") if origin.strip()]
    if not origins:
        origins = [origin.strip() for origin in DEFAULT_CORS_ORIGINS.split(",")]
    allow_credentials = "*" not in origins
    return origins, allow_credentials


def get_openai_api_key() -> str:
    return (os.getenv("OPENAI_API_KEY") or "").strip()


def is_llm_configured() -> bool:
    key = get_openai_api_key()
    return bool(key and key.lower() not in PLACEHOLDER_KEYS)


def get_llm_model_name() -> str:
    if is_llm_configured():
        return (os.getenv("MODEL_NAME") or "gpt-4o-mini").strip() or "gpt-4o-mini"
    return "local-hybrid-engine"


def get_openai_api_base() -> str:
    return (os.getenv("OPENAI_API_BASE") or "https://api.openai.com/v1").strip()

