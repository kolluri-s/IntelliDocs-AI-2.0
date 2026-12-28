# IntelliDocs AI 3.0 — deployment and public launch

**Nothing was pushed, deployed, registered or published during this upgrade.** Work was based on the previously saved 2.0 source archive; the GitHub public repository and live frontend were inspected in a browser. Direct clone failed TLS validation, so compare the archive with your current clone before merging. Existing Render and Vercel accounts remain yours.

## 1. Preview on Windows before changing the live app
Extract the ZIP and open IntelliDocs-AI-3.0 in VS Code. Use Python 3.12 and Node.js 22+.
In PowerShell terminal 1:
```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
notepad .env
```
Set GEMINI_API_KEY to your existing key locally, EMBEDDING_PROVIDER=gemini for low-memory mode, leave DEMO_ACCESS_CODE empty, and set GEMINI_MODEL to the same supported model already working in your current deployment. Do not share or commit the key.
```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --no-proxy-headers
```
In terminal 2, from the extracted root:
```powershell
cd frontend
Copy-Item .env.local.example .env.local
npm ci
npm run dev
```
Visit http://localhost:3000; click Try a sample, load Project Cedar, and ask how many documents the project processed (expected 320, page 2). Try the study guide and then your own non-sensitive PDF. The first local-model run differs: install requirements-local.txt (CPU PyTorch, model weights) and set EMBEDDING_PROVIDER=local; see README.

## 2. Safe Git workflow
Do not replace your existing repository blindly. Clone it to another folder using Git on your own computer, create a branch, copy the upgrade files into it, and compare changes. Do not copy any real .env files. Review changes and then run tests.
```powershell
git clone https://github.com/kolluri-s/IntelliDocs-AI-2.0.git
cd IntelliDocs-AI-2.0
git switch -c public-launch-v3
# Copy the extracted 3.0 project files over this directory using File Explorer.
git status
git diff
git add .
git diff --cached --stat
git commit -m "Upgrade IntelliDocs AI for public launch"
# Only when ready, push preview branch. This does not merge main.
git push -u origin public-launch-v3
```
Check GitHub Actions. Preview branches may still trigger configured hosting integrations; review those settings first. Use a separate staging backend if you need to test new API changes without affecting production. Never deploy tests.browser_fixture.

## 3. Backend: existing Render Web Service
Use your existing backend, rather than creating a second paid service, when ready for an approved production update.
- Root directory: backend
- Build: python -m pip install -r requirements.txt
- Start: python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-proxy-headers
- Health check: /health
- Keep your existing GEMINI_API_KEY, GEMINI_MODEL and GEMINI_EMBEDDING_MODEL if already working. Avoid changing them unnecessarily.
- EMBEDDING_PROVIDER=gemini on low-memory Render; local Sentence Transformers remains available elsewhere.
- ALLOWED_ORIGINS=https://intellidocs-ai-nu.vercel.app (plus exact approved preview origins separated by commas, not wildcard; remove later).
- DEMO_ACCESS_CODE: unset or blank. If it is still non-empty the public frontend will show a configuration error.
- Configure the following explicitly on existing services; editing render.yaml alone may not update manually configured services.

| Backend variable | Initial value |
|---|---|
| SESSION_TTL_SECONDS | 1800 |
| MAX_SESSIONS | 6 |
| MAX_DOCUMENTS | 3 |
| MAX_CHUNKS | 120 |
| MAX_PDF_PAGES | 60 |
| MAX_UPLOAD_BYTES | 8388608 |
| MAX_QUESTIONS_PER_SESSION | 20 |
| SESSION_STARTS_PER_MINUTE | 6 |
| GLOBAL_AI_CALLS_PER_MINUTE | 16 |
| GLOBAL_AI_CALLS_PER_24H | 200 |
| GLOBAL_REQUESTS_PER_MINUTE | 120 |
| IP_REQUESTS_PER_MINUTE | 45 |
| OMP_NUM_THREADS | 1 |
| OPENBLAS_NUM_THREADS | 1 |
| ENABLE_ANALYTICS | false (true only if you want aggregate events) |

These are conservative starting values, NOT verified provider quotas, production capacity or cost limits. Adjust daily/minute budgets to your actual Gemini quota. A question can use multiple calls; an embedding batch is one call, but may contain many input chunks. Limits are per process and reset on restart. Render's proxy can cause users to share peer limits. Do not trust arbitrary forwarded headers. Monitor capacity before increasing limits or inviting many users.

## 4. Frontend: Vercel
- Project root: frontend. Framework: Next.js. Install: npm ci. Build: npm run build.
- NEXT_PUBLIC_API_URL = your actual existing HTTPS Render backend URL (not localhost).
- NEXT_PUBLIC_SITE_URL = https://intellidocs-ai-nu.vercel.app (or your eventual custom domain).
- NEXT_PUBLIC_ENABLE_ANALYTICS = true only if ENABLE_ANALYTICS=true on Render.
- NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION = optional Search Console HTML tag content token (not the whole meta tag).
- Redeploy after changing public environment variables: Next.js builds them into browser bundles.
- Never add GEMINI_API_KEY to Vercel's NEXT_PUBLIC variables.
- Review preview and verify the backend and frontend, then merge only after approval. Updating backend first preserves the old UI's compatible endpoints. Vercel's existing production domain does not need to change.
- Rollback: revert the merge or redeploy last known good commit in both hosts; restore environment settings if needed.

## 5. SEO, verification and analytics
The app generates /sitemap.xml, /robots.txt, canonical URLs and social metadata with a branded social image. Workspace and feedback are marked noindex. The site URL can be changed from the environment.
1. Open https://search.google.com/search-console and add a URL-prefix property for the production HTTPS URL.
2. Use HTML tag verification; copy only the content token into NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION and redeploy. Verify in Search Console.
3. Submit https://intellidocs-ai-nu.vercel.app/sitemap.xml. Request indexing for the homepage. Indexing is not immediate or guaranteed.
4. Optional analytics: set both flags above and redeploy. Render logs include fixed event names and running process totals (page_view, session_started, sample_loaded, upload_completed, answer_completed). These are event counts, not unique people or durable statistics. No questions, filenames, document contents or user identifiers are in event payloads. No cookies. Counts reset on restart; export aggregated totals if desired. Bots can inflate counts. Interested in richer analytics later? Review Vercel Web Analytics plan and privacy settings.
5. Feedback is a working review form that opens a prefilled public GitHub issue draft; the visitor must submit it on GitHub. Enable repository Issues, and monitor them. No new database or contact address is assumed.

## 6. Pre-launch checklist
- Anonymous desktop and real Android/iOS session starts.
- Test sample files, native mobile picker, multiple PDFs, citation expansion, invalid file and scanned PDF messages.
- Verify uploaded non-sensitive documents remain isolated across two incognito sessions; end a session and confirm its token is invalid.
- Verify quota failures and cold starts are clearly shown; no API secret appears in bundle or repository.
- Check homepage metadata, sample links, sitemap, privacy and feedback draft. Test feedback with a harmless message; do not publish unless approved.
- Monitor Render memory and logs, Gemini quotas, latency and user feedback; begin with 10–20 testers, increase gradually.
- Read SECURITY.md, review PyMuPDF licensing, dependency security and Gemini processing terms before a broad launch.

Reference links (check plan details and provider docs at deployment):
- https://render.com/docs/free
- https://vercel.com/docs/builds/configure-a-build
- https://ai.google.dev/gemini-api/docs/models
- https://ai.google.dev/gemini-api/docs/pricing
- https://ai.google.dev/gemini-api/terms
- https://search.google.com/search-console
