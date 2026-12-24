import json

import pytest
from fastapi.testclient import TestClient

from app.errors import unavailable
from app.main import create_app
from tests.conftest import png

GOOD = {"isLeaf": True, "matchesCrop": True, "certainty": "medium",
        "possibleDiseases": ["early blight"], "visibleSymptoms": "Brown spots."}


def call(settings, services, reply, crop="Tomato"):
    class Double:
        async def vision(self, prompt, jpeg, schema):
            if reply is None:
                raise unavailable("gemini_unavailable", "down")
            return reply

    services.vision.gemini = Double()
    with TestClient(create_app(settings, services)) as client:
        return client.post("/leaf-analysis", files={"image": ("a.png", png())}, data={"crop": crop})


@pytest.mark.parametrize("reply,crop,status", [
    (json.dumps(GOOD), "Tomato", "prediction"),
    ("```json\n" + json.dumps(GOOD | {"certainty": "low"}) + "\n```", "Tomato", "uncertain"),
    (json.dumps(GOOD | {"isLeaf": False}), "Tomato", "uncertain"),
    (json.dumps(GOOD), "Mango", "unsupported_crop"),
])
def test_vision_results(settings, services, reply, crop, status):
    body = call(settings, services, reply, crop).json()
    assert body["status"] == status
    assert all(p["score"] is None for p in body["predictions"])


@pytest.mark.parametrize("reply,code", [(None, "gemini_unavailable"), ("a leaf", "invalid_model_output")])
def test_vision_failures(settings, services, reply, code):
    response = call(settings, services, reply)
    assert (response.status_code, response.json()["error"]["code"]) == (503, code)
