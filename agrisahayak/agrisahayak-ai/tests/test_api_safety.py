import io
import wave
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from google.genai import errors

from app.deps import build_services
from app.main import create_app
from app.services.gemini import GeminiClient
from tests.conftest import FARM, FakeEmbeddings, make_settings, png, write_index


def wav(seconds):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(16000)
        out.writeframes(b"\x00\x00" * int(16000 * seconds))
    return buffer.getvalue()


def leaf(client, data, crop="Tomato"):
    return client.post("/leaf-analysis", files={"image": ("x.png", data)}, data={"crop": crop})


@pytest.mark.parametrize("data,status", [(b"not an image", 415), (png((50, 50)), 422), (png(fmt="GIF"), 415)])
def test_invalid_images(client, data, status):
    assert leaf(client, data).status_code == status


def test_oversized_upload(client):
    assert leaf(client, b"0" * (6 * 1024 * 1024)).status_code == 413


def test_no_api_key(client):
    response = leaf(client, png())
    assert (response.status_code, response.json()["error"]["code"]) == (503, "gemini_not_configured")


@pytest.mark.parametrize("data,status,code", [
    (b"garbage", 415, "unsupported_media"),
    (wav(61), 413, "audio_too_long"),
    (wav(1), 503, "gemini_not_configured"),
])
def test_audio(client, data, status, code):
    response = client.post("/transcribe", files={"audio": ("a.wav", data)}, data={"language": "Hindi"})
    assert (response.status_code, response.json()["error"]["code"]) == (status, code)


def test_voice_calls_advisory_and_speaks(settings, services):
    class Double:
        async def transcribe(self, data, language):
            return "How often should I water?"

        async def speak(self, text):
            assert "[S1]" not in text
            return b"RIFFfake"

    services.gemini = Double()
    with TestClient(create_app(settings, services)) as client:
        form = {k: v for k, v in FARM.items() if k != "question"} | {"speak": "true"}
        body = client.post("/voice", files={"audio": ("a.wav", wav(1))}, data=form).json()
    assert body["advisory"]["sources"][0]["filename"] == "tomato.pdf" and body["answerAudioBase64"]


def test_tts_without_key(client):
    response = client.post("/synthesize", json={"text": "नमस्ते", "language": "Hindi"})
    assert response.status_code == 503


def test_missing_index(tmp_path, llm):
    settings = make_settings(tmp_path)
    with TestClient(create_app(settings, build_services(settings, llm=llm, embeddings=FakeEmbeddings()))) as client:
        assert client.post("/chat", json={"question": "water?"}).status_code == 503
        assert client.get("/ready").json()["checks"]["index"] is False
        assert client.get("/health").status_code == 200


@pytest.mark.parametrize("error,code", [
    (errors.APIError(429, {"error": {}}), "gemini_rate_limited"),
    (errors.APIError(403, {"error": {}}), "gemini_unavailable"),
    (ConnectionError(), "gemini_unavailable"),
])
def test_gemini_failures(tmp_path, error, code):
    class Models:
        async def generate_content(self, **kwargs):
            raise error

        async def get(self, **kwargs):
            raise error

    settings = make_settings(tmp_path)
    write_index(settings)
    gemini = GeminiClient(settings, client=SimpleNamespace(aio=SimpleNamespace(models=Models())))
    with TestClient(create_app(settings, build_services(settings, gemini=gemini, embeddings=FakeEmbeddings()))) as client:
        response = client.post("/chat", json={"question": "water tomato"})
        assert (response.status_code, response.json()["error"]["code"]) == (503, code)
        assert client.get("/ready").status_code == 503


def test_service_key(tmp_path, llm):
    settings = make_settings(tmp_path, service_api_key="k" * 32)
    with TestClient(create_app(settings, build_services(settings, llm=llm))) as client:
        assert client.post("/chat", json={"question": "hi"}).status_code == 401
        assert client.get("/health").status_code == 200


def test_validation_error_does_not_echo_input(client):
    response = client.post("/chat", json={"question": "secret" * 500})
    assert response.status_code == 422 and "secret" not in response.text
