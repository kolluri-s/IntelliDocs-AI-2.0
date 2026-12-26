"""Test-only server; never deploy. Uses deterministic mock AI and real PDF/FAISS."""
from dataclasses import replace
from app.config import Settings
from app.main import create_app
from tests.test_api import FakeEmbedder, FakeGenerator

app = create_app(replace(Settings(), access_code="", origins=("http://localhost:3000",),
                         global_rate=500, ip_rate=500, ai_rate=500), FakeEmbedder(), FakeGenerator())
