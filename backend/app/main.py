from collections import deque, defaultdict
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
import asyncio
import hmac
import logging
import secrets
import time
import uuid
from typing import Literal
from collections import Counter

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator
from starlette.concurrency import run_in_threadpool

from .config import Settings
from .rag import Document, Gemini, InputError, LocalEmbedder, ProviderError, extract_pdf, grounded_response, normalize, retrieve

log = logging.getLogger("uvicorn.error")

@dataclass
class Session:
    expiry: float
    documents: dict[str, Document] = field(default_factory=dict)
    questions: int = 0
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)

class Store:
    def __init__(self, settings: Settings):
        self.cfg = settings
        self.sessions: dict[str, Session] = {}

    def purge(self):
        now = time.monotonic()
        for token, session in list(self.sessions.items()):
            if session.expiry <= now and not session.lock.locked():
                del self.sessions[token]

    def create(self):
        self.purge()
        if len(self.sessions) >= self.cfg.max_sessions:
            raise HTTPException(503, "Session capacity reached. Try again later.")
        token = secrets.token_urlsafe(32)
        self.sessions[token] = Session(time.monotonic()+self.cfg.ttl)
        return token

    def get(self, authorization: str | None):
        self.purge()
        scheme, _, token = (authorization or "").partition(" ")
        if scheme.lower() != "bearer" or not token or len(token) > 100:
            raise HTTPException(401, "Start a new session.")
        session = self.sessions.get(token)
        if session is None or session.expiry <= time.monotonic():
            raise HTTPException(401, "Session expired. Start a new session.")
        return token, session

    def ensure(self, token, session):
        if self.sessions.get(token) is not session or session.expiry <= time.monotonic():
            raise HTTPException(401, "Session expired. Start a new session.")

class WindowLimiter:
    def __init__(self):
        self.hits: dict[str, deque] = defaultdict(deque)

    def allow(self, entries: list[tuple[str, int]]) -> bool:
        now = time.monotonic()
        for key in list(self.hits):
            queue = self.hits[key]
            while queue and queue[0] <= now-60:
                queue.popleft()
            if not queue:
                del self.hits[key]
        if any(len(self.hits.get(key, ())) >= limit for key, limit in entries):
            return False
        for key, _ in entries:
            self.hits[key].append(now)
        return True

class RequestGuard:
    """Bound concurrent HTTP bodies, actual streamed bytes and per-peer/global request rate."""
    def __init__(self, app, cfg: Settings):
        self.app, self.cfg = app, cfg
        self.limiter = WindowLimiter()
        self.active = 0

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        async def error(code, detail):
            response = JSONResponse({"detail": detail}, status_code=code,
                                    headers={"Cache-Control": "no-store", "Retry-After": "60"} if code == 429 else {"Cache-Control": "no-store"})
            await response(scope, receive, send)
        if scope.get("path") == "/health" or scope["method"] == "OPTIONS":
            return await self.app(scope, receive, send)
        client = scope.get("client") or ("unknown", 0)
        entries = [("global", self.cfg.global_rate), ("ip:"+client[0], self.cfg.ip_rate)]
        if scope.get("path") == "/api/sessions" and scope["method"] == "POST":
            entries.append(("start:"+client[0], self.cfg.session_start_rate))
        if not self.limiter.allow(entries):
            return await error(429, "Too many requests. Try again in a minute.")
        if self.active >= 4:
            return await error(503, "Server busy. Try again shortly.")
        self.active += 1
        try:
            if scope["method"] in {"POST", "PUT", "PATCH"}:
                limit = self.cfg.max_upload+65536 if scope.get("path") == "/api/documents" else 8192
                headers = dict(scope["headers"])
                if b"content-length" in headers:
                    try:
                        n = int(headers[b"content-length"])
                    except ValueError:
                        return await error(400, "Invalid Content-Length.")
                    if n < 0 or n > limit:
                        return await error(413, "Request too large.")
                # Read at most limit bytes, including chunked requests; cap slow uploads.
                body = bytearray()
                try:
                    async with asyncio.timeout(30):
                        while True:
                            message = await receive()
                            if message["type"] == "http.disconnect":
                                return
                            piece = message.get("body", b"")
                            if len(body)+len(piece) > limit:
                                return await error(413, "Request too large.")
                            body.extend(piece)
                            if not message.get("more_body"):
                                break
                except TimeoutError:
                    return await error(408, "Upload timed out.")
                sent = False
                async def replay():
                    nonlocal sent
                    if not sent:
                        sent = True
                        return {"type": "http.request", "body": bytes(body), "more_body": False}
                    return await receive()
                await self.app(scope, replay, send)
            else:
                await self.app(scope, receive, send)
        finally:
            self.active -= 1

class AccessRequest(BaseModel):
    access_code: str = Field(default="", max_length=256)

class AnalyticsEvent(BaseModel):
    event: Literal["page_view", "session_started", "sample_loaded", "upload_completed", "answer_completed"]

class Question(BaseModel):
    question: str = Field(min_length=1, max_length=1200)
    @field_validator("question")
    @classmethod
    def not_blank(cls, value):
        if not value.strip():
            raise ValueError("Question is required.")
        return value.strip()

def doc_info(doc: Document):
    return {"id": doc.id, "name": doc.name, "pages": doc.pages, "chunks": len(doc.chunks)}

def create_app(cfg: Settings | None = None, embedder=None, generator=None):
    cfg = cfg or Settings()
    gemini = Gemini(cfg)
    embedder = embedder or (LocalEmbedder(cfg.local_model) if cfg.provider == "local" else gemini)
    generator = generator or gemini
    store = Store(cfg)
    heavy = asyncio.Lock()
    ai_limiter = WindowLimiter()
    analytics_counts = Counter()

    @asynccontextmanager
    async def lifespan(app):
        async def clean():
            while True:
                await asyncio.sleep(30)
                store.purge()
        task = asyncio.create_task(clean())
        try:
            yield
        finally:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass

    app = FastAPI(title="IntelliDocs AI", version="3.0.0", lifespan=lifespan,
                  docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def safe_headers(request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(InputError)
    async def invalid(request, exc):
        return JSONResponse({"detail": str(exc)}, status_code=422)

    @app.exception_handler(ProviderError)
    async def provider_error(request, exc):
        return JSONResponse({"detail": str(exc)}, status_code=502)

    @asynccontextmanager
    async def expensive():
        if heavy.locked():
            raise HTTPException(503, "Another document operation is running. Try again shortly.")
        async with heavy:
            if not ai_limiter.allow([("ai-operations", cfg.ai_rate)]):
                raise HTTPException(429, "AI operation limit reached. Try again in a minute.")
            yield

    @app.get("/health")
    async def health():
        # Liveness only; does not call Gemini or download models.
        return {"status": "ok", "embedding_provider": cfg.provider}

    @app.post("/api/analytics", status_code=200)
    async def analytics(body: AnalyticsEvent):
        if not cfg.analytics_enabled:
            return {"ok": False}
        analytics_counts[body.event] += 1
        # No user identifiers or request content. Counts reset on restart; logs may be retained by hosts.
        log.info("analytics event=%s process_total=%d", body.event, analytics_counts[body.event])
        return {"ok": True}

    @app.post("/api/sessions", status_code=201)
    async def start(body: AccessRequest):
        if cfg.access_code and not hmac.compare_digest(body.access_code.encode(), cfg.access_code.encode()):
            raise HTTPException(403, "Invalid access code.")
        return {"token": store.create(), "expires_in": cfg.ttl,
                "max_documents": cfg.max_docs, "max_upload_bytes": cfg.max_upload}

    @app.delete("/api/sessions")
    async def end(authorization: str | None = Header(default=None)):
        token, session = store.get(authorization)
        async with session.lock:
            store.ensure(token, session)
            del store.sessions[token]
        return {"ok": True}

    @app.get("/api/documents")
    async def list_docs(authorization: str | None = Header(default=None)):
        token, session = store.get(authorization)
        async with session.lock:
            store.ensure(token, session)
            return {"documents": [doc_info(d) for d in session.documents.values()]}

    @app.post("/api/documents", status_code=201)
    async def upload(files: list[UploadFile] = File(...), authorization: str | None = Header(default=None)):
        try:
            token, session = store.get(authorization)
            async with session.lock:
                store.ensure(token, session)
                if not files or len(files)+len(session.documents) > cfg.max_docs:
                    raise HTTPException(422, f"Maximum {cfg.max_docs} documents per session.")
                total_bytes = 0
                total_chunks = sum(len(d.chunks) for d in session.documents.values())
                pending = []
                async with expensive():
                    for file in files:
                        name = (file.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
                        if not name.lower().endswith(".pdf") or len(name) > 160 or any(ord(c) < 32 for c in name):
                            raise HTTPException(422, "Only PDFs with valid filenames are supported.")
                        raw = await file.read(cfg.max_upload-total_bytes+1)
                        total_bytes += len(raw)
                        if total_bytes > cfg.max_upload:
                            raise HTTPException(413, "Upload exceeds size limit.")
                        doc_id = uuid.uuid4().hex
                        pages, chunks = await run_in_threadpool(extract_pdf, raw, name, doc_id, cfg)
                        total_chunks += len(chunks)
                        if total_chunks > cfg.max_chunks:
                            raise HTTPException(422, f"Session exceeds {cfg.max_chunks} chunks. Remove documents first.")
                        pending.append((doc_id, name, pages, chunks))
                        del raw
                    # Atomic commit: no partial uploads if an extraction or embedding fails.
                    new = []
                    for doc_id, name, pages, chunks in pending:
                        vectors = await run_in_threadpool(embedder.encode, [c.text for c in chunks])
                        vectors = normalize(vectors)
                        if len(vectors) != len(chunks):
                            raise ProviderError("Embedding count mismatch.")
                        new.append(Document(doc_id, name, pages, chunks, vectors))
                    store.ensure(token, session)
                    session.documents.update({d.id: d for d in new})
                return {"documents": [doc_info(d) for d in session.documents.values()]}
        finally:
            for file in files:
                await file.close()

    @app.delete("/api/documents/{document_id}")
    async def delete_doc(document_id: str, authorization: str | None = Header(default=None)):
        token, session = store.get(authorization)
        async with session.lock:
            store.ensure(token, session)
            if session.documents.pop(document_id, None) is None:
                raise HTTPException(404, "Document not found.")
            return {"documents": [doc_info(d) for d in session.documents.values()]}

    @app.post("/api/ask")
    async def ask(body: Question, authorization: str | None = Header(default=None)):
        token, session = store.get(authorization)
        async with session.lock:
            store.ensure(token, session)
            if not session.documents:
                raise HTTPException(409, "Upload documents before asking a question.")
            if session.questions >= cfg.max_questions:
                raise HTTPException(429, "Session question limit reached.")
            async with expensive():
                session.questions += 1
                sources = await run_in_threadpool(retrieve, body.question, list(session.documents.values()), embedder)
                if not sources:
                    return grounded_response("", [])
                answer = await run_in_threadpool(generator.answer, body.question, sources)
                store.ensure(token, session)
                return grounded_response(answer, sources)

    app.add_middleware(RequestGuard, cfg=cfg)
    app.add_middleware(CORSMiddleware, allow_origins=list(cfg.origins),
                       allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
                       allow_headers=["Authorization", "Content-Type"], max_age=600)
    return app

app = create_app()
