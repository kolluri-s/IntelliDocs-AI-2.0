# IntelliDocs AI 3.0 — verification report (28 December 2026)

## Baseline
GitHub main was inspected in the browser (visible commit 1c3cab8, initial 2.0); the live Vercel app was observed displaying the workspace and access-code field. A direct Git clone failed TLS certificate validation. Used the previously saved IntelliDocs-AI-2.0.zip source archive rather than bypassing certificate validation. The archive's directory structure, README and stack match the visible repository, but exact commit equivalence is not verified.

## Executed tests
| Check | Result |
|---|---|
| Backend pytest | 16 passed, including 3 new tests (public start throttling, analytics validation and daily budget). |
| Frontend npm test | 3 passed. |
| Next.js route type generation and TypeScript checking | Passed. |
| Next.js production build | Passed with all homepage, workspace, privacy, feedback and metadata routes generated. |
| Built standalone frontend + mock FastAPI browser smoke | Passed: new landing, public session, two-document upload, question, real FAISS retrieval, citation page 2 expansion, session restore, document deletion, session end. |
| Chromium mobile viewport 390 x 844 | Passed: no horizontal overflow, both bundled sample PDFs, native file chooser event and file upload. Browser emulation, not a physical phone. |
| Feedback draft | Passed: input reviewed, expected prefilled GitHub issue link constructed without posting. |
| Visual review | Desktop homepage, mobile homepage and desktop chat screenshots inspected. |
| SEO | Static robots.txt verified and sitemap route built; no Search Console verification or indexing claim. |
| ZIP | Source-only packaging; no .env secrets, build output, node_modules or dependency caches. |

Tested using Python 3.12.16, Node 24.24.0, Next.js 16.5.3, Chromium 158.0.8127.0. The default local browser wrapper was missing; download through Playwright's CDN was denied, so a temporary npm-distributed Chromium runtime was used only for local testing and is excluded from the ZIP. The backend uses deterministic mock generation and embeddings with real PyMuPDF and FAISS in the tests, no real API calls. Backend test run reported two dependency deprecation warnings; unit frontend run reported a non-blocking module type warning.

## Unverified / limitations
- No changes to GitHub, Vercel, Render or marketing accounts. Production live backend, real Gemini key/model/quota and physical Android/iPhone behavior not verified.
- No full load or penetration test, multi-instance support, durable analytics or persistence, third-party privacy/legal audit or accessibility audit. Free-tier uptime, capacity and cost depend on host/provider terms and traffic.
- Public demo intentionally has no login; session tokens are bearer capabilities. Limits are process-local, reset on restart and direct-peer rate limits may be shared by users behind the proxy. Hosted defaults are conservative. See SECURITY.md.
- Analytics off by default; enabling both flags logs fixed event totals, not unique user analytics or a separate analytics dashboard.
- Feedback is a GitHub issue draft, not private or automatically submitted. Repository Issues must be enabled. Privacy notice is a draft reflecting code behavior, not legal certification.
- Two sample PDFs are fictional. They exercise the real upload/retrieval path, which needs actual Gemini/embedding availability in production; sample answer shown on landing is explicitly illustrative.
- SEO metadata and sitemap do not guarantee indexing or rankings. Register ownership and verify Search Console manually. No custom domain or paid services were purchased.
- Existing generation and local/remote embedding configuration preserved. Keep the currently working model IDs on Render.
