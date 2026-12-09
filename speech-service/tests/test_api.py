"""API tests. They use a stand-in model, so they check OUR logic (validation, language
choice, prompts, error handling), not Whisper's accuracy."""
from types import SimpleNamespace as NS

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app, settings, transcriber


class FakeModel:
    supported_languages = ["en", "hi", "kn", "ur", "es"]

    def __init__(self):
        self.calls = []
        self.detect_calls = 0
        self.fail = False

    def detect_language(self, audio):
        self.detect_calls += 1
        probs = [("hi", 0.5), ("en", 0.3), ("ur", 0.15), ("kn", 0.05)]
        return "hi", 0.5, probs

    def transcribe(self, audio, **kwargs):
        if self.fail:
            raise RuntimeError("boom")
        self.calls.append(kwargs)
        words = [NS(word=" आज", start=0.0, end=0.4, probability=0.9),
                 NS(word=" weather", start=0.4, end=0.8, probability=0.8)]
        seg = NS(start=0.0, end=0.8, text=" आज weather", words=words)
        return iter([seg]), NS(language="hi", language_probability=0.9)


@pytest.fixture()
def client():
    fake = FakeModel()
    transcriber.model, transcriber.load_error = fake, None
    c = TestClient(app)  # not used as a context manager: skips the real model loading
    c.fake = fake
    yield c
    transcriber.model, transcriber.load_error = None, None


def pcm(seconds=1.0, value=1000):
    return (np.full(int(16000 * seconds), value, dtype="<i2")).tobytes()


def post(client, body=None, **params):
    return client.post("/transcribe", params=params, content=pcm() if body is None else body,
                       headers={"Content-Type": "application/octet-stream"})


def test_health_ok(client):
    r = client.get("/health").json()
    assert r["status"] == "ok" and r["ready"] and r["model"] == settings.model


def test_health_loading_and_error():
    transcriber.model, transcriber.load_error = None, None
    c = TestClient(app)
    assert c.get("/health").json()["status"] == "loading"
    transcriber.load_error = "OSError: no network"
    r = c.get("/health").json()
    assert r["status"] == "error" and "no network" in r["error"]
    transcriber.load_error = None


def test_transcribe_503_when_model_not_ready():
    transcriber.model, transcriber.load_error = None, "OSError: no network"
    r = TestClient(app).post("/transcribe", content=pcm())
    assert r.status_code == 503 and r.json()["error"]["code"] == "MODEL_LOAD_FAILED"
    transcriber.load_error = None
    r = TestClient(app).post("/transcribe", content=pcm())
    assert r.status_code == 503 and r.json()["error"]["code"] == "MODEL_LOADING"


def test_auto_detect_is_restricted_to_allowed_languages(client):
    r = post(client, language="auto").json()
    assert r["language"] == "hi"                       # "ur" is not in AUTO_DETECT_LANGUAGES
    assert r["language_probability"] == pytest.approx(0.5 / 0.85, abs=1e-3)
    assert client.fake.calls[0]["language"] == "hi"
    assert client.fake.calls[0]["task"] == "transcribe"  # never translate


def test_response_shape_and_unicode(client):
    r = post(client, language="hi").json()
    assert r["text"] == "आज weather"
    assert [w["word"] for w in r["words"]] == [" आज", " weather"]
    p = r["processing"]
    assert p["audio_seconds"] == 1.0 and p["inference_ms"] >= 0 and p["model"] == settings.model


def test_explicit_language_skips_detection(client):
    assert post(client, language="kn").json()["language"] == "kn"
    assert client.fake.detect_calls == 0


def test_code_switch_prompt_and_context(client):
    post(client, language="hi", context="earlier words")
    prompt = client.fake.calls[0]["initial_prompt"]
    assert "weather" in prompt and prompt.endswith("earlier words")
    post(client, language="en")
    assert client.fake.calls[1]["initial_prompt"] is None


@pytest.mark.parametrize("kwargs,body,status,code", [
    (dict(language="xx"), None, 400, "UNSUPPORTED_LANGUAGE"),
    (dict(sample_rate=44100), None, 400, "UNSUPPORTED_SAMPLE_RATE"),
    (dict(sample_rate="abc"), None, 400, "INVALID_REQUEST"),
    ({}, b"\x01\x02\x03", 400, "INVALID_AUDIO"),
    ({}, pcm(0.05), 400, "AUDIO_TOO_SHORT"),
    ({}, b"", 400, "AUDIO_TOO_SHORT"),
    ({}, pcm(settings.max_audio_seconds + 1), 413, "AUDIO_TOO_LONG"),
])
def test_validation_errors(client, kwargs, body, status, code):
    r = post(client, body, **kwargs)
    assert r.status_code == status
    assert r.json()["error"]["code"] == code


def test_inference_failure_returns_500_json(client):
    client.fake.fail = True
    r = post(client, language="en")
    assert r.status_code == 500 and r.json()["error"]["code"] == "INFERENCE_FAILED"
