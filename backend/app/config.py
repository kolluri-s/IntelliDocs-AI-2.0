import os
from dataclasses import dataclass, field
from dotenv import load_dotenv

load_dotenv()

def integer(key: str, default: int, minimum: int = 1) -> int:
    value = int(os.getenv(key, str(default)))
    if value < minimum:
        raise ValueError(f"{key} must be >= {minimum}")
    return value

@dataclass(frozen=True)
class Settings:
    api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"))
    provider: str = field(default_factory=lambda: os.getenv("EMBEDDING_PROVIDER", "local"))
    local_model: str = field(default_factory=lambda: os.getenv("LOCAL_EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2"))
    embedding_model: str = field(default_factory=lambda: os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001"))
    origins: tuple[str, ...] = field(default_factory=lambda: tuple(s.strip().rstrip("/") for s in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if s.strip()))
    access_code: str = field(default_factory=lambda: os.getenv("DEMO_ACCESS_CODE", ""))
    ttl: int = field(default_factory=lambda: integer("SESSION_TTL_SECONDS", 3600))
    max_sessions: int = field(default_factory=lambda: integer("MAX_SESSIONS", 12))
    max_docs: int = field(default_factory=lambda: integer("MAX_DOCUMENTS", 8))
    max_chunks: int = field(default_factory=lambda: integer("MAX_CHUNKS", 240))
    max_upload: int = field(default_factory=lambda: integer("MAX_UPLOAD_BYTES", 12*1024*1024))
    max_pages: int = field(default_factory=lambda: integer("MAX_PDF_PAGES", 100))
    max_text: int = field(default_factory=lambda: integer("MAX_PDF_TEXT_CHARS", 180000))
    max_questions: int = field(default_factory=lambda: integer("MAX_QUESTIONS_PER_SESSION", 30))
    global_rate: int = field(default_factory=lambda: integer("GLOBAL_REQUESTS_PER_MINUTE", 120))
    ip_rate: int = field(default_factory=lambda: integer("IP_REQUESTS_PER_MINUTE", 45))
    analytics_enabled: bool = field(default_factory=lambda: os.getenv("ENABLE_ANALYTICS", "false").lower() == "true")
    session_start_rate: int = field(default_factory=lambda: integer("SESSION_STARTS_PER_MINUTE", 6))
    daily_ai_calls: int = field(default_factory=lambda: integer("GLOBAL_AI_CALLS_PER_24H", 200))
    ai_rate: int = field(default_factory=lambda: integer("GLOBAL_AI_CALLS_PER_MINUTE", 16))

    def __post_init__(self):
        if self.provider not in {"local", "gemini"}:
            raise ValueError("EMBEDDING_PROVIDER must be local or gemini")
        if not self.origins or "*" in self.origins:
            raise ValueError("ALLOWED_ORIGINS must list explicit origins")
