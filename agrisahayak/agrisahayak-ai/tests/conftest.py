"""Test doubles live only here. They test service logic, not model quality."""
import io

import pytest
from fastapi.testclient import TestClient
from langchain_core.documents import Document
from PIL import Image

from app.config import Settings
from app.deps import build_services
from app.main import create_app
from app.rag.index_store import VectorIndex

CONCEPTS = [["water", "irrigat", "पानी", "पाणी"], ["fertili", "खाद", "खत"], ["tomato", "टमाटर", "टोमॅटो"],
            ["wheat", "गेहूं", "गहू"], ["blight", "रोग"]]
TOMATO = "Tomato irrigation: water tomato plants when the top soil is dry. Avoid waterlogging during flowering."
WHEAT = "Wheat fertilizer: apply fertilizer to wheat according to a soil test report."


class FakeEmbeddings:
    def embed_query(self, text):
        low = text.lower()
        return [float(any(w in low for w in words)) for words in CONCEPTS] + [0.01]

    def embed_documents(self, texts):
        return [self.embed_query(t) for t in texts]


class FakeLLM:
    reply, ready = "Water the tomato when the top soil is dry [S1].", True

    async def generate(self, system, user):
        return self.reply

    async def is_ready(self):
        return self.ready


def make_settings(tmp_path, **kwargs):
    kwargs.setdefault("gemini_api_key", "")  # tests never use a real key
    return Settings(_env_file=None, index_dir=tmp_path / "index", embedding_model="test", **kwargs)


def write_index(settings):
    docs = [Document(page_content=text, metadata={"title": title, "filename": f"{title}.pdf", "page": 1})
            for title, text in (("tomato", TOMATO), ("wheat", WHEAT))]
    VectorIndex.build(docs, FakeEmbeddings()).save(settings.index_dir, "test")


def png(size=(256, 256), fmt="PNG"):
    buffer = io.BytesIO()
    Image.new("RGB", size, "green").save(buffer, fmt)
    return buffer.getvalue()


@pytest.fixture
def llm():
    return FakeLLM()


@pytest.fixture
def settings(tmp_path):
    return make_settings(tmp_path)


@pytest.fixture
def services(settings, llm):
    write_index(settings)
    return build_services(settings, llm=llm, embeddings=FakeEmbeddings())


@pytest.fixture
def client(settings, services):
    with TestClient(create_app(settings, services)) as test_client:
        yield test_client


FARM = {"crop": "Tomato", "growthStage": "Flowering", "district": "Nashik", "state": "Maharashtra",
        "language": "English", "question": "How often should I water the crop?"}
