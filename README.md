# IntelliDocs AI 3.0

A production-oriented portfolio application for asking questions across multiple PDFs with document and page citations. This upgrade uses the saved 2.0 source archive and preserves its RAG backend. The repository and live 2.0 app were inspected in a browser; direct Git clone failed TLS validation, so exact archive/commit byte identity is unverified.

## Stack and architecture

- Next.js App Router, React, TypeScript, Tailwind CSS and Lucide icons.
- FastAPI, PyMuPDF, NumPy, FAISS IndexFlatIP (normalized cosine similarity).
- Sentence Transformers (local CPU embeddings, all-MiniLM-L6-v2) or Gemini embeddings (lightweight hosted option).
- Google Gemini Developer API for answer generation.
- Docker Compose, Vercel configuration, Render Blueprint, GitHub Actions.

```text
Browser: Next.js UI
    | HTTPS JSON/multipart + private session bearer token
    v
FastAPI: validate PDF -> PyMuPDF -> page-aware overlapping chunks
    |                            |
    |                    local Sentence Transformers
    |                    OR Gemini embedding API
    v                            v
Session-isolated chunks & vectors in memory
    | query embedding -> FAISS cosine search -> top five passages
    v
Gemini text generation -> citation-ID validation -> page/excerpt citations
    |
    v
Browser answer + expandable sources
```

The original PDF bytes are not kept as a document library; uploaded files are temporarily handled by the multipart parser and closed after processing. Extracted text and vectors are kept in memory for the session; the user retains the original PDFs. Chat messages are stored in frontend state until refresh or deletion. Each question is independently grounded in the current documents, not conversational memory. Scanned/image-only PDFs require OCR elsewhere.

## 1. Prerequisites (Windows 10/11)

Install Python **3.12** 64-bit, Node.js **22 LTS or newer**, Git, and optionally Docker Desktop. Check in PowerShell:

```powershell
py -3.12 --version
node --version
npm --version
git --version
```

Get your Gemini API key at <https://aistudio.google.com/api-keys>. Choose a project/model with available quota. Never commit or share the API key. The default generation model is `gemini-3.5-flash-lite`, the documented replacement for the retired 2.5 Flash; if unavailable for your project, change `GEMINI_MODEL` to a supported text generation model from AI Studio.

## 2. Start the backend locally (PowerShell)

Open the extracted IntelliDocs-AI-3.0 folder in VS Code. In terminal 1:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
# Install CPU-only PyTorch to avoid downloading unnecessary CUDA packages:
.\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r requirements-local.txt
Copy-Item .env.example .env
notepad .env
```

Paste your real Gemini key after `GEMINI_API_KEY=`. Save and close Notepad. Leave `EMBEDDING_PROVIDER=local` to use Sentence Transformers, then run:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --no-proxy-headers
```

Open <http://localhost:8000/health>. A status of ok indicates the process is running, not API/model connectivity. The first upload downloads the embedding model from Hugging Face and may take a few minutes.

**Low-memory alternative:** in a fresh virtual environment, install `requirements.txt` instead of `requirements-local.txt` and set `EMBEDDING_PROVIDER=gemini` in .env. This does not install PyTorch or use local embeddings, but still uses FAISS and Gemini for Q&A. In this mode all indexed text is sent to Gemini for embeddings. Keep documents non-confidential.

Linux/macOS: use `python3.12 -m venv .venv`, `source .venv/bin/activate`, `pip install ...`, `cp .env.example .env`, then the same uvicorn command. For Mac, install PyTorch normally rather than using the CPU wheel URL.

## 3. Start frontend (PowerShell)

In a second terminal at project root:

```powershell
cd frontend
Copy-Item .env.local.example .env.local
npm ci
npm run dev
```

Open <http://localhost:3000>. Choose Open workspace, start a session, upload a couple of text-based PDFs, and ask a question. Expand the source cards to see the citation page and excerpt. Use the trash button to remove a document, or the close button to end the session.

## 4. Docker setup (alternative)

First create `backend/.env` as above and add the key. Docker Compose builds the full local embedding setup by default.

```powershell
docker compose up --build
```

For the lightweight variant, set `EMBEDDING_PROVIDER=gemini` in backend/.env and run:

```powershell
$env:INSTALL_LOCAL="false"
docker compose up --build
```

Visit localhost:3000. Stop with `docker compose down`. The services bind only to localhost. The model cache is not mounted by default, so rebuilding/recreating the backend can require another model download.

## 5. Deploy a free-tier portfolio demo

Render free instances have 512 MB RAM and can sleep, restart, and lose ephemeral state. Render expressly recommends against using free instances for production. The supplied Blueprint defaults to the remote embedding option and restricted upload limits to avoid loading PyTorch into 512 MB. Actual memory, latency, and quota still require verification.

1. Create a GitHub repository (private is fine if connected to your hosting accounts).
2. From project root (never commit .env):

```powershell
git init
git add .
git commit -m "IntelliDocs AI 3.0 public launch"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

3. In Render, create a Blueprint using the repository and root `render.yaml`. Fill `GEMINI_API_KEY` and `ALLOWED_ORIGINS` (temporarily use http://localhost:3000). Deploy and copy the HTTPS service URL. Alternatively select Web Service manually, root directory backend, Python runtime, build/start commands from render.yaml.
4. In Vercel, import that repository, set Root Directory to **frontend**, Framework to Next.js, install command npm ci. Add `NEXT_PUBLIC_API_URL` with the actual Render HTTPS URL (no trailing path). Deploy.
5. In Render, edit `ALLOWED_ORIGINS` to your exact Vercel production origin, e.g. `https://your-project.vercel.app`. Add additional authorized origins separated by commas if needed. Do not add wildcard origins. Restart the backend.
6. Visit the deployed frontend. Open the workspace, start a public session; upload a small non-confidential PDF; ask a question and check page citations. If the service is waking up, wait and retry. Verify unauthorized, cross-session, and deletion behavior.

**Important:** Vercel's public API URL is intentionally public. The Gemini secret exists only on Render or local backend. The browser talks directly to Render, avoiding a Vercel function upload proxy. The public demo has no login; a session bearer token is not per-user authentication. Leave DEMO_ACCESS_CODE unset or blank on the existing Render service. Check your hosting and API account quotas and billing settings before opening it to others. No guarantee of zero cost or model availability.

Official references (checked December 2026):
- Render free limitations: https://render.com/docs/free
- Render compute plans: https://render.com/docs/compute-plans
- Vercel root directory: https://vercel.com/docs/builds/configure-a-build
- Gemini models: https://ai.google.dev/gemini-api/docs/models
- Gemini pricing: https://ai.google.dev/gemini-api/docs/pricing
- Gemini deprecations: https://ai.google.dev/gemini-api/docs/deprecations
- Embeddings REST reference: https://ai.google.dev/api/embeddings

## 6. Tests

Backend (PowerShell, from backend):

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest -q
```

Frontend (from frontend):

```powershell
npm ci
npm run typecheck
npm test
npm run build
```

The tests use generated PDFs, real PyMuPDF and FAISS, and deterministic mock AI components. No Gemini account is needed for tests. A manual smoke test using your key and a live model is required before deployment. See TEST-REPORT.md for checks performed during packaging.

## API

All routes except health, analytics and session creation require `Authorization: Bearer <session token>`. Session creation accepts JSON access_code. API answers are plain JSON; no HTML is rendered from LLM text.

| Method | Route | Behavior |
|---|---|---|
| GET | /health | Liveness, embedding provider |
| POST | /api/sessions | Create a random token; returns token, TTL, upload limits |
| DELETE | /api/sessions | Delete all session data |
| GET | /api/documents | List session documents |
| POST | /api/documents | Multipart files repeated under files; atomic indexing |
| DELETE | /api/documents/{id} | Delete a document and its vectors |
| POST | /api/ask | JSON question; answer and source citations |

Example PowerShell (after backend starts):

```powershell
$s = Invoke-RestMethod http://localhost:8000/api/sessions -Method Post -ContentType application/json -Body '{"access_code":""}'
$h = @{Authorization="Bearer $($s.token)"}
curl.exe -H "Authorization: Bearer $($s.token)" -F "files=@C:\path\sample.pdf" http://localhost:8000/api/documents
Invoke-RestMethod http://localhost:8000/api/ask -Method Post -Headers $h -ContentType application/json -Body '{"question":"What is the document about?"}'
```

## Privacy and hardening

Read SECURITY.md before sharing a hosted instance. Free Gemini API content may be used to improve Google's products, subject to Google's terms. Local embeddings still send retrieved excerpts and questions to Gemini for answer generation. In remote embedding mode all chunks are sent to Gemini. Only upload data you are allowed to share. This code has not undergone a professional security audit.

### Optional browser integration test

The synthetic PDF in examples/sample.pdf is safe for a live demo. Ask: “How many documents did Project Cedar process?” The expected answer is 320, citing page 2.

For a no-key browser test, install Playwright in your backend venv, then install its Chromium browser:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt playwright
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe -m uvicorn tests.browser_fixture:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Run the frontend with `npm run dev` in another terminal. In a third terminal from backend, run:

```powershell
.\.venv\Scripts\python.exe -m tests.browser_smoke
```

This test-only server returns deterministic answers and must never be deployed. If a system Chromium is already installed, you can set CHROMIUM_PATH to its executable.

## 3.0 launch resources
Read [DEPLOYMENT.md](DEPLOYMENT.md) for the existing Render/Vercel upgrade, [LAUNCH-KIT.md](LAUNCH-KIT.md) for marketing and the 30-day plan, and [TEST-REPORT.md](TEST-REPORT.md) for verified checks. The landing page links to /workspace, two synthetic sample PDFs, /privacy and /feedback. Aggregate analytics are optional (both frontend and backend flags).
