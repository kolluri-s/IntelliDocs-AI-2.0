from dataclasses import replace
import time

import fitz
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app, Store
from app.rag import Chunk, grounded_response, split_text, extract_pdf, InputError, ProviderError, Gemini, normalize

class FakeEmbedder:
    """Deterministic keyword vectors for integration tests; real FAISS search is used."""
    def encode(self, texts, *, query=False):
        return np.array([[1+text.lower().count("apple"), 1+text.lower().count("banana"), 1+text.lower().count("carrot")] for text in texts], dtype=np.float32)

class FakeGenerator:
    def answer(self, question, sources):
        return "The document describes " + sources[0].text + " [S1]"

def pdf(*pages):
    with fitz.open() as doc:
        for text in pages:
            p = doc.new_page()
            if text:
                p.insert_text((72, 72), text)
        return doc.tobytes()

def client(**kwargs):
    cfg = replace(Settings(), access_code="", global_rate=500, ip_rate=500, ai_rate=500, **kwargs)
    return TestClient(create_app(cfg, FakeEmbedder(), FakeGenerator()))

def session(c, code=""):
    response = c.post("/api/sessions", json={"access_code":code})
    assert response.status_code == 201, response.text
    return {"Authorization": "Bearer "+response.json()["token"]}

def upload(c, auth, *files):
    return c.post("/api/documents", headers=auth, files=[("files",(name, data,"application/pdf")) for name,data in files])

def test_end_to_end_multiple_pdf_citation_and_delete():
    with client() as c:
        auth = session(c)
        r = upload(c, auth, ("fruit.pdf",pdf("banana banana banana", "apple apple apple apple")),
                   ("veg.pdf",pdf("carrot carrot carrot carrot")))
        assert r.status_code == 201, r.text
        docs = r.json()["documents"]
        assert len(docs)==2 and docs[0]["pages"]==2
        answer = c.post("/api/ask",headers=auth,json={"question":"apple apple apple apple"})
        assert answer.status_code == 200, answer.text
        citation = answer.json()["citations"][0]
        assert citation["filename"]=="fruit.pdf" and citation["page"]==2
        assert "[S1]" in answer.json()["answer"]
        assert c.delete("/api/documents/"+docs[0]["id"],headers=auth).status_code==200
        assert len(c.get("/api/documents",headers=auth).json()["documents"])==1
        answer = c.post("/api/ask",headers=auth,json={"question":"carrot"})
        assert answer.json()["citations"][0]["filename"]=="veg.pdf"
        assert c.delete("/api/sessions",headers=auth).status_code==200
        assert c.get("/api/documents",headers=auth).status_code==401

def test_session_isolation():
    with client() as c:
        a,b = session(c), session(c)
        doc = upload(c,a,("secret.pdf",pdf("apple private"))).json()["documents"][0]
        assert c.get("/api/documents",headers=b).json()=={"documents":[]}
        assert c.delete("/api/documents/"+doc["id"],headers=b).status_code==404
        assert c.post("/api/ask",headers=b,json={"question":"apple"}).status_code==409
        assert c.get("/api/documents").status_code==401

def test_invalid_pdf_batch_is_atomic():
    with client() as c:
        auth=session(c)
        r=upload(c,auth,("valid.pdf",pdf("apple")),("bad.pdf",b"not a PDF"))
        assert r.status_code==422
        assert c.get("/api/documents",headers=auth).json()=={"documents":[]}

def test_empty_pdf_and_invalid_filename_rejected():
    with client() as c:
        auth=session(c)
        assert upload(c,auth,("empty.pdf",pdf(""))).status_code==422
        assert upload(c,auth,("fake.txt",pdf("apple"))).status_code==422

def test_limits_and_invalid_question():
    with client(max_docs=1,max_questions=1) as c:
        a=session(c)
        assert upload(c,a,("1.pdf",pdf("apple")),("2.pdf",pdf("pear"))).status_code==422
        assert upload(c,a,("1.pdf",pdf("apple"))).status_code==201
        assert c.post("/api/ask",headers=a,json={"question":" "}).status_code==422
        assert c.post("/api/ask",headers=a,json={"question":"apple"}).status_code==200
        assert c.post("/api/ask",headers=a,json={"question":"apple"}).status_code==429

def test_body_limit_including_chunked():
    with client(max_upload=1024) as c:
        a=session(c)
        assert upload(c,a,("big.pdf",pdf("apple")+b"x"*2000)).status_code==413
        r=c.post("/api/ask",headers={**a,"Content-Type":"application/json"},
                 content=(b"x"*4096 for _ in range(3)))
        assert r.status_code==413

def test_cors_exact_origins():
    with client() as c:
        allowed=c.options("/api/documents",headers={"Origin":"http://localhost:3000","Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"Authorization"})
        denied=c.options("/api/documents",headers={"Origin":"https://evil.example","Access-Control-Request-Method":"GET"})
        assert allowed.headers["access-control-allow-origin"]=="http://localhost:3000"
        assert "access-control-allow-origin" not in denied.headers

def test_rate_limit_and_access_code():
    cfg=replace(Settings(),access_code="invite",global_rate=3,ip_rate=3)
    with TestClient(create_app(cfg,FakeEmbedder(),FakeGenerator())) as c:
        assert c.post("/api/sessions",json={"access_code":"wrong"}).status_code==403
        auth=session(c,"invite")
        assert c.get("/api/documents",headers=auth).status_code==200
        assert c.get("/api/documents",headers=auth).status_code==429

def test_expired_and_capacity():
    cfg=replace(Settings(),max_sessions=1)
    store=Store(cfg)
    token=store.create()
    with pytest.raises(Exception) as error:
        store.create()
    assert error.value.status_code==503
    store.sessions[token].expiry=time.monotonic()-1
    store.purge()
    assert token not in store.sessions
    assert store.create()!=token

def test_split_and_extraction_limits():
    parts=split_text(" ".join(str(i) for i in range(300)))
    assert len(parts)==2 and parts[0].split()[-35:]==parts[1].split()[:35]
    with pytest.raises(InputError):
        extract_pdf(pdf("one","two"),"a.pdf","id",replace(Settings(),max_pages=1))

def test_citation_validation():
    sources=[Chunk("id","file.pdf",3,"source text")]
    assert grounded_response("Fact [S1]",sources)["citations"][0]["page"]==3
    assert grounded_response("Fact [S99]",sources)["citations"]==[]
    assert grounded_response("No citation",sources)["citations"]==[]

def test_normalization_and_missing_key():
    assert np.allclose(normalize(np.array([[3,4]])), [[.6,.8]])
    with pytest.raises(ProviderError):
        normalize(np.array([[0,0]]))
    with pytest.raises(ProviderError):
        Gemini(replace(Settings(),api_key="")).call("some-model","generateContent",{})

def test_gemini_wire_format_mock(monkeypatch):
    g=Gemini(replace(Settings(),api_key="not-a-real-key"))
    calls=[]
    def call(model,action,body):
        calls.append((model,action,body))
        if action=="batchEmbedContents":
            return {"embeddings":[{"values":[1,2]} for _ in body["requests"]]}
        return {"candidates":[{"content":{"parts":[{"text":"Fact [S1]"}]}}]}
    monkeypatch.setattr(g,"call",call)
    assert g.encode(["sample"],query=True).shape==(1,2)
    assert calls[0][2]["requests"][0]["taskType"]=="RETRIEVAL_QUERY"
    assert g.answer("What?",[Chunk("id","x.pdf",1,"Fact")])=="Fact [S1]"
    assert "systemInstruction" in calls[1][2]

def test_public_access_and_start_rate():
    cfg = replace(Settings(), access_code="", session_start_rate=2, global_rate=500, ip_rate=500)
    with TestClient(create_app(cfg,FakeEmbedder(),FakeGenerator())) as c:
        session(c)
        session(c)
        assert c.post("/api/sessions",json={}).status_code == 429

def test_analytics_is_opt_in_and_allowlisted():
    for enabled in (False,True):
        with client(analytics_enabled=enabled) as c:
            assert c.post("/api/analytics",json={"event":"page_view"}).json() == {"ok":enabled}
            assert c.post("/api/analytics",json={"event":"private-file.pdf"}).status_code == 422

def test_daily_ai_budget(monkeypatch):
    from app import rag
    g = Gemini(replace(Settings(),api_key="mock-key",daily_ai_calls=1))
    class DummyResponse:
        status_code=200
        def json(self): return {"ok":True}
    class DummyClient:
        def __init__(self, **kwargs): pass
        def __enter__(self): return self
        def __exit__(self,*args): pass
        def post(self,*args,**kwargs): return DummyResponse()
    monkeypatch.setattr(rag.httpx,"Client",DummyClient)
    assert g.call("model","generateContent",{}) == {"ok":True}
    with pytest.raises(ProviderError,match="Daily AI budget"):
        g.call("model","generateContent",{})
