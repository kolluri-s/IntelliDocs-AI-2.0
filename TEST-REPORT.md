# Packaging verification

Date: 26 December 2026

| Check | Result |
|---|---|
| Backend pytest | PASS — 13 tests |
| PDF extraction and chunking | PASS with real PyMuPDF 1.26.6 |
| Similarity search and source page lookup | PASS with real FAISS 1.16.1 |
| Gemini request/response shape | PASS using mocked provider; no network calls |
| API end-to-end | PASS using FastAPI TestClient, deterministic embeddings and generation |
| Next.js TypeScript type checking | PASS |
| Frontend unit tests | PASS — 3 tests |
| Next.js production build | PASS — Next.js 16.5.3 |
| npm audit --omit=dev | PASS — registry reported zero known production dependency vulnerabilities at check time |
| Browser smoke (production Next.js build + running FastAPI fixture) | PASS — create session, upload two PDFs, ask, view page-2 citation, refresh/restore, delete, reset, mobile width |
| Docker image build | NOT RUN — Docker CLI unavailable |
| Live Gemini API | NOT RUN — no user API key supplied |
| Real Sentence Transformers model download/inference | NOT RUN — model/PyTorch not installed in test environment |
| Vercel and Render deployment, memory/load/security penetration testing | NOT RUN — hosting accounts and live service not configured |

Python 3.12.16, Node.js 24.24.0, FastAPI 0.141.1, NumPy 2.3.5, pytest 9.2.0. The browser was headless Chromium; the desktop screenshot was visually checked. Test warnings from upstream pytest/Starlette integrations and Node module detection did not fail the checks.

The AI mocks deliberately use deterministic keyword vector scores and a fixed answer generator; this verifies application logic, not semantic quality or live model behavior. No production secrets, user documents, dependency caches, virtual environments, or compiled build artifacts are included in the ZIP. The frontend package-lock.json is included.

Remaining production work is listed in SECURITY.md. This is a production-oriented codebase for local use and a constrained portfolio demo, not a claim of certified production readiness or an already deployed public service.
