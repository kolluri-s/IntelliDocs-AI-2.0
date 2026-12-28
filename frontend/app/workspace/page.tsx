"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRef } from "react";
import { track } from "@/lib/analytics";
import { ArrowUp, BookOpen, CheckCircle2, ChevronDown, FileText, Files, FolderOpen, LoaderCircle, LockKeyhole, Plus, Sparkles, Trash2, UploadCloud, X } from "lucide-react";
import { Answer, ApiError, DocumentInfo, SessionInfo, request, validateFiles } from "@/lib/api";

type Turn = { question: string; response?: Answer; error?: string };
const SESSION_KEY = "intellidocs-session-v2";
const suggestions = ["Summarize the key points", "What are the main conclusions?", "Compare the uploaded documents"];

export default function Workspace() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const [sampleIntent, setSampleIntent] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [drag, setDrag] = useState(false);

  const end = useRef<HTMLDivElement>(null);
  const operation = useRef(false);

  useEffect(() => {
    setSampleIntent(new URLSearchParams(window.location.search).get("sample") === "1");
    let cancelled = false;
    async function restore() {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw) as SessionInfo;
        const data = await request<{documents: DocumentInfo[]}>("/api/documents", saved.token);
        if (!cancelled) { setSession(saved); setDocuments(data.documents); }
      } catch (e) {
        if (!cancelled) {
          if (e instanceof ApiError && e.status !== 401) setError("Could not restore the session. Refresh to retry or start a new one.");
          else sessionStorage.removeItem(SESSION_KEY);
        }
      } finally { if (!cancelled) setLoading(false); }
    }
    void restore();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => { if (turns.length) end.current?.scrollIntoView({behavior: "smooth"}); }, [turns]);

  function forget() {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null); setDocuments([]); setTurns([]); setQuestion("");
  }
  function failure(e: unknown) {
    if (e instanceof ApiError && e.status === 401) {
      forget(); setError("Your session expired or the server restarted. Start a new session and upload your files again.");
    } else if (e instanceof ApiError && e.status === 403) setError("This server is not configured for public sessions. The operator must disable DEMO_ACCESS_CODE.");
    else setError(e instanceof Error ? e.message : "Something went wrong.");
  }
  async function perform(label: string, fn: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true; setBusy(label); setError("");
    try { await fn(); } catch (e) { failure(e); }
    finally { operation.current = false; setBusy(""); }
  }
  async function createSession() {
    const info = await request<SessionInfo>("/api/sessions", undefined, {method: "POST", body: JSON.stringify({access_code:""})});
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(info));
    setSession(info); setDocuments([]); setTurns([]);
    track("session_started");
    return info;
  }
  function start() {
    void perform("Starting session (first visit may take a minute)", async () => { await createSession(); });
  }
  function sample(filename = "Project Cedar.pdf", path = "/sample.pdf") {
    if (operation.current) return;
    void perform("Loading and indexing sample PDF", async () => {
      const info = session || await createSession();
      const res = await fetch(path);
      if (!res.ok) throw new Error("Sample is temporarily unavailable.");
      const file = new File([await res.blob()], filename, {type:"application/pdf"});
      const invalid = validateFiles([file], info.max_documents-documents.length, info.max_upload_bytes);
      if (invalid) throw new Error(invalid);
      const form = new FormData(); form.append("files", file);
      const data = await request<{documents: DocumentInfo[]}>("/api/documents", info.token, {method:"POST", body:form});
      setDocuments(data.documents); track("sample_loaded"); setSampleIntent(false);
    });
  }
  function reset() {
    if (!session || !window.confirm("End this session and remove all its documents?")) return;
    void perform("Ending session", async () => {
      await request("/api/sessions", session.token, {method:"DELETE"}); forget();
    });
  }
  function upload(files: File[]) {
    if (!session || operation.current) return;
    const invalid = validateFiles(files, session.max_documents-documents.length, session.max_upload_bytes);
    if (invalid) { setError(invalid); return; }
    void perform("Reading and indexing PDFs", async () => {
      const form = new FormData();
      files.forEach(file => form.append("files", file));
      const data = await request<{documents: DocumentInfo[]}>("/api/documents", session.token, {method:"POST", body:form});
      setDocuments(data.documents); track("upload_completed");
    });
  }
  function remove(id: string) {
    if (!session) return;
    void perform("Removing document", async () => {
      const data = await request<{documents: DocumentInfo[]}>("/api/documents/"+encodeURIComponent(id), session.token, {method:"DELETE"});
      setDocuments(data.documents);
      // Clear chat because it may contain excerpts from the removed document.
      setTurns([]);
    });
  }
  function ask(text: string) {
    const q = text.trim();
    if (!q || !session || !documents.length || operation.current) return;
    setQuestion("");
    void perform("Finding relevant passages", async () => {
      setTurns(previous => [...previous, {question:q}]);
      try {
        const response = await request<Answer>("/api/ask", session.token, {method:"POST",body:JSON.stringify({question:q})});
        setTurns(previous => previous.map((t,i) => i===previous.length-1 ? {...t,response} : t));
        track("answer_completed");
      } catch (e) {
        setTurns(previous => previous.map((t,i) => i===previous.length-1 ? {...t,error:e instanceof Error ? e.message : "Question failed."} : t));
        throw e;
      }
    });
  }

  const disabled = !!busy || loading;
  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row md:overflow-hidden">
      <aside className="flex w-full shrink-0 flex-col border-b border-[#dce5df] bg-[#f0f5ef] md:w-[310px] md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-6 py-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#175e50] text-white shadow-sm"><BookOpen size={23}/></div>
            <div><h1 className="text-lg font-bold tracking-[-.04em]">IntelliDocs<span className="text-[#39846a]"> AI</span></h1><p className="text-xs text-[#677875]">Document workspace</p></div>
          </Link>
          {session && <button title="End session" aria-label="End session" onClick={reset} disabled={disabled} className="rounded-lg p-2 text-[#5b7168] hover:bg-white"><X size={20}/></button>}
        </div>
        <div className="flex flex-1 flex-col gap-5 px-5 pb-5 md:min-h-0">
          {!session ? <div className="rounded-xl border border-[#d7e4da] bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><LockKeyhole size={16}/> Start a session</div>
            <p className="mb-3 text-xs leading-relaxed text-[#53695d]">Start a temporary session to upload non-confidential PDFs. No access code needed.</p>
            <button disabled={disabled} onClick={start} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#175e50] px-3 py-3 text-sm font-semibold text-white hover:bg-[#124c41]"><Plus size={18}/> Start session</button>
          </div> : <div className="flex items-center justify-between rounded-lg bg-[#deeee2] px-3 py-2 text-xs font-medium text-[#256449]"><span className="flex items-center gap-2"><CheckCircle2 size={15}/> Session active</span><span>{documents.length}/{session.max_documents} files</span></div>}
          <section className="flex flex-col gap-3 md:min-h-0">
            <div className="flex items-center justify-between"><h2 className="text-xs font-bold tracking-[.1em] text-[#667b70] uppercase">Documents</h2><span className="text-xs text-[#677875]">{documents.length}</span></div>
            <label onDragOver={e=>{e.preventDefault();if(session&&!disabled)setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);upload(Array.from(e.dataTransfer.files));}} className={`relative flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-3 py-5 transition focus-within:ring-2 focus-within:ring-[#39846a] ${drag?"border-[#175e50] bg-[#d8eee0]":"border-[#b9cfc0] bg-[#f9fcf8]"} ${!session||disabled||documents.length>=session.max_documents?"opacity-50":"cursor-pointer hover:border-[#39846a]"}`}>
              <input aria-label="Choose PDF files" type="file" multiple accept="application/pdf,.pdf" disabled={!session||disabled||documents.length>=session.max_documents} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={e=>{upload(Array.from(e.target.files || [])); e.target.value="";}}/>
              <UploadCloud size={24} className="mb-1 text-[#39846a]"/><span className="text-sm font-semibold">Upload PDFs</span><span className="text-xs text-[#677875]">Tap to browse or drop files</span>{session&&<span className="text-[11px] text-[#677875]">Up to {Math.floor(session.max_upload_bytes/1048576)} MB per upload</span>}
            </label>
            {!documents.some(d=>d.name==="Project Cedar.pdf") && <button disabled={disabled || !!session && documents.length>=session.max_documents} onClick={()=>sample()} className="rounded-lg border border-[#b9cfc0] bg-white px-3 py-3 text-sm font-semibold text-[#175e50]">{sampleIntent?"Load sample PDF to get started":"Try sample PDF"}</button>}
            {!documents.some(d=>d.name==="Practice Study Guide.pdf") && <button disabled={disabled || !!session && documents.length>=session.max_documents} onClick={()=>sample("Practice Study Guide.pdf","/study-guide.pdf")} className="rounded-lg border border-[#b9cfc0] bg-white px-3 py-3 text-sm font-semibold text-[#175e50]">Try study guide sample</button>}
            <div className="flex flex-wrap gap-3 justify-center text-xs text-[#175e50]"><a href="/sample.pdf" download="Project Cedar.pdf" className="underline">Download Cedar PDF</a><a href="/study-guide.pdf" download="Practice Study Guide.pdf" className="underline">Download study guide</a></div>
            <div className="space-y-2 overflow-auto md:max-h-[45vh]">
              {documents.map(doc=><div key={doc.id} className="flex items-center gap-3 rounded-lg border border-[#dce5df] bg-white p-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-[#edf5ed] text-[#39846a]"><FileText size={18}/></div>
                <div className="min-w-0 flex-1"><p title={doc.name} className="truncate text-sm font-semibold">{doc.name}</p><p className="text-xs text-[#677875]">{doc.pages} {doc.pages===1?"page":"pages"} · Indexed</p></div>
                <button title={`Remove ${doc.name}`} aria-label={`Remove ${doc.name}`} onClick={()=>remove(doc.id)} disabled={disabled} className="rounded p-1.5 text-[#677875] hover:bg-[#fbe8e4] hover:text-[#9e302b]"><Trash2 size={17}/></button>
              </div>)}
              {!documents.length && <div className="flex items-center gap-2 py-2 text-xs text-[#677875]"><FolderOpen size={16}/> No documents yet</div>}
            </div>
          </section>
          <div className="mt-auto rounded-xl border border-[#d7e4da] bg-[#e7efe5] p-3 text-xs leading-relaxed text-[#53695d]"><LockKeyhole size={15} className="mb-1.5 text-[#39846a]"/> Session data is temporary. Text may be sent to Gemini; avoid confidential files. <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/feedback" className="underline">Feedback</Link></div>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col md:min-h-0">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce5df] bg-[#fbfdfb] px-5 py-4 md:px-8">
          <div><h2 className="font-semibold tracking-tight">Document chat</h2><p className="mt-0.5 text-xs text-[#677875]">Answers grounded in your PDFs</p></div>
          <div className="flex items-center gap-2 rounded-full border border-[#dce5df] bg-white px-3 py-1.5 text-xs text-[#53695d]"><Sparkles size={14} className="text-[#39846a]"/> Gemini · RAG</div>
        </header>
        <div className="flex min-h-[360px] flex-1 flex-col overflow-y-auto">
          {error && <div role="alert" className="mx-auto mt-4 flex w-[calc(100%-2.5rem)] max-w-3xl items-start gap-2 rounded-lg border border-[#f0c8bd] bg-[#fff2ed] px-4 py-3 text-sm text-[#913d2f]"><span className="flex-1">{error}</span><button aria-label="Dismiss error" onClick={()=>setError("")}><X size={16}/></button></div>}
          {turns.length===0 ? <div className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center">
            <div className="paper-grid mb-6 grid h-24 w-24 place-items-center rounded-3xl border border-[#dce5df] bg-[#eef5eb] shadow-sm"><div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#175e50] text-white"><Files size={30}/></div></div>
            <h2 className="text-3xl font-bold tracking-[-.045em] md:text-4xl">Ask your documents anything.</h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#677875] md:text-base">{documents.length?"Your documents are indexed. Ask a question and find exactly where the answer comes from.":"Start a session, upload your PDFs and get answers with page-level source citations."}</p>
            <div className="mt-7 flex max-w-xl flex-wrap justify-center gap-2">{(documents.some(d=>d.name==="Project Cedar.pdf")?["How many documents did Project Cedar process?",...suggestions]:suggestions).map(s=><button key={s} disabled={!documents.length||disabled} onClick={()=>ask(s)} className="rounded-full border border-[#d0dfd3] bg-white px-4 py-2 text-sm text-[#315c4d] hover:bg-[#e7f0e7]">{s}</button>)}</div>
          </div> : <div className="mx-auto w-full max-w-3xl space-y-8 px-5 py-7">
            {turns.map((turn,i)=><article key={i} className="space-y-4">
              <div className="flex justify-end"><div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-[#175e50] px-4 py-3 text-sm leading-relaxed text-white">{turn.question}</div></div>
              <div className="flex items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#d1e0d4] bg-[#e4f0e5] text-[#175e50]"><Sparkles size={18}/></div>
                <div className="min-w-0 flex-1">
                  <div className="mb-2 text-xs font-semibold text-[#53695d]">IntelliDocs AI</div>
                  {turn.response ? <><p className="whitespace-pre-wrap break-words text-sm leading-7">{turn.response.answer}</p>
                    {!!turn.response.citations.length && <div className="mt-4 space-y-2"><h3 className="text-xs font-bold uppercase tracking-wide text-[#677875]">Sources</h3>{turn.response.citations.map(c=><details key={c.id} className="rounded-xl border border-[#dce5df] bg-white p-3"><summary className="flex cursor-pointer list-none items-center gap-2 text-sm"><span className="rounded bg-[#e5f0e6] px-2 py-1 text-xs font-bold text-[#175e50]">{c.id}</span><FileText size={15} className="shrink-0 text-[#39846a]"/><span className="min-w-0 flex-1 truncate" title={c.filename}>{c.filename}</span><span className="shrink-0 text-xs text-[#677875]">Page {c.page}</span><ChevronDown size={15} className="shrink-0"/></summary><p className="mt-3 whitespace-pre-wrap break-words border-t border-[#dce5df] pt-3 text-xs leading-6 text-[#53695d]">{c.excerpt}</p></details>)}</div>}
                  </> : <p className="flex items-center gap-2 text-sm text-[#677875]">{turn.error ? turn.error : <><LoaderCircle size={16} className="animate-spin"/> Finding relevant passages…</>}</p>}
                </div>
              </div>
            </article>)}
          </div>}
          <div ref={end}/>
        </div>
        <footer className="border-t border-[#dce5df] bg-[#f8faf7] px-5 pb-4 pt-3 md:px-8">
          <div className="mx-auto max-w-3xl">
            {busy && <p role="status" className="mb-2 flex items-center gap-2 text-xs text-[#39846a]"><LoaderCircle size={14} className="animate-spin"/>{busy}…</p>}
            <form onSubmit={e=>{e.preventDefault();ask(question);}} className="flex items-end gap-2 rounded-2xl border border-[#cddcd0] bg-white p-2 shadow-sm focus-within:border-[#39846a]">
              <textarea aria-label="Ask a question" rows={2} maxLength={1200} disabled={!documents.length||disabled} value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();ask(question);}}} placeholder={documents.length?"Ask a question about your documents…":"Upload a PDF to begin"} className="min-h-12 flex-1 resize-none rounded-xl px-3 py-2 text-sm placeholder:text-[#8c9a92] focus:outline-none"/>
              <button type="submit" title="Send question" aria-label="Send question" disabled={!question.trim()||!documents.length||disabled} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#175e50] text-white hover:bg-[#124c41]"><ArrowUp size={20}/></button>
            </form>
            <p className="mt-2 text-center text-[11px] text-[#677875]">AI may make mistakes. Check the cited pages before relying on an answer.</p>
          </div>
        </footer>
      </main>
    </div>
  );
}
