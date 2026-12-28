# Security and production readiness

## Implemented controls

- Cryptographically random 256-bit bearer capability tokens, session-scoped document lookup, fixed expiry (30 minutes in the launch configuration), deletion and periodic cleanup.
- Public frontend sends no code; backend retains optional shared demo code for rollback. Leave blank for public access. No browser-side AI secrets.
- Explicit-origin CORS, no cookie credentials, no raw model HTML, cache-control no-store, basic browser security headers.
- Size, page, text, chunk, document, question and session limits; actual streamed HTTP body bounds and upload timeout.
- Content signature checks, encrypted/scanned/unreadable file rejection, no filesystem path derived from upload name, no original PDF archive.
- Global, direct-peer, per-session question and remote API call limits including a rolling 24-hour in-process cap and session-creation throttling; serial expensive operations; capped concurrent HTTP requests.
- Grounding instructions and checked source identifiers mapped to actual pages. This checks reference existence, not factual accuracy or semantic entailment.
- Provider key in HTTP header, fixed endpoint URL, no provider error-body exposure, no document-content logging in application code. Optional allowlisted aggregate event counts go to service logs without event payload identifiers.

## Design constraints

- Temporary **single-process** store; exactly one Uvicorn worker and one instance. All sessions expire or disappear on process restart; no database, backups, or multi-instance routing.
- Rate limit counters are in memory and reset on process restart. Direct peer limiting deliberately does not trust forwarded IP headers; behind a shared proxy legitimate users may share the same limit. Use a trusted proxy configuration or distributed rate limiter for real traffic.
- Session token in browser sessionStorage, not a full user authentication system; anyone with the token can access the session. End sessions on shared devices. Server sessions created before a tab closes expire by TTL. Token handling does not protect against a compromised browser or same-origin XSS.
- PDF parsing happens inside the process, not a sandboxed job. Malicious or unusually complex PDFs can stress CPU/memory despite limits. No malware scanning, OCR, durable document storage, or enforced processing deadline for a native parser hang. Use trusted PDFs only in this demo.
- LLM prompt injection and hallucination are not eliminated by the grounding prompt and citation checks. Do not treat answers as authority. No external tools are enabled for the model.
- No automated deletion mechanism at Gemini; verify provider terms, retention and data processing requirements. Do not upload confidential content.
- Per-request and per-session quotas are not monetary spending caps. Configure provider budget and quota limits; monitor usage.
- Python dependencies are constrained, but not hash-locked; npm lockfile is included. Review dependencies and updates before production. PyMuPDF is dual AGPL/commercial; review its license obligations before distributing or offering a hosted service. Consult project dependency licenses.

## Before real public production

1. Deploy on sufficient measured compute, add authentication and authorization, TLS, trusted reverse proxy, request/worker timeout, and distributed rate limiting.
2. Isolate PDF parsing with strict process resource limits and scan files; add background jobs, persistent encrypted storage if required, user deletion workflows and backups.
3. Add per-user quotas, provider cost controls, monitoring/alerts, structured redacted logs, vulnerability scans, dependency lockfiles, security review and abuse testing.
4. Validate provider APIs, data-use terms, RAG answer quality and citations, browser flows, expected load, recovery and accessibility.
5. Use a non-free hosting plan if availability and persistence are required. The included free-tier demo config is not an SLA-backed production service.
