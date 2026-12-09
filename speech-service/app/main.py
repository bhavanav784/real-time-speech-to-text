"""SpeechFlow speech service (FastAPI + Faster-Whisper).

POST /transcribe : raw 16 kHz mono 16-bit little-endian PCM in the request body.
GET  /health     : readiness and model information.
"""
import logging
import threading
from contextlib import asynccontextmanager

import numpy as np
from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .config import SAMPLE_RATE, load_settings
from .errors import ServiceError
from .schemas import HealthResponse, TranscribeResponse
from .transcriber import Transcriber

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("speechflow")

settings = load_settings()
transcriber = Transcriber(settings)

MIN_AUDIO_SECONDS = 0.2


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Load in the background so /health answers ("loading") while the model downloads.
    threading.Thread(target=transcriber.load, name="model-loader", daemon=True).start()
    yield


app = FastAPI(title="SpeechFlow Speech Service", version="0.1.0", lifespan=lifespan)


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


@app.exception_handler(ServiceError)
async def service_error_handler(_: Request, exc: ServiceError):
    return _error(exc.status, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    where = ".".join(str(p) for p in first.get("loc", []) if p != "query")
    return _error(400, "INVALID_REQUEST", f"Invalid '{where}': {first.get('msg', 'bad value')}")


@app.exception_handler(Exception)
async def unexpected_error_handler(_: Request, exc: Exception):
    log.exception("Unhandled error")
    return _error(500, "INTERNAL_ERROR", "Unexpected error in the speech service.")


@app.get("/health", response_model=HealthResponse)
def health():
    if transcriber.ready:
        status = "ok"
    elif transcriber.load_error:
        status = "error"
    else:
        status = "loading"
    return HealthResponse(
        status=status,
        ready=transcriber.ready,
        model=settings.model,
        device=settings.device,
        compute_type=settings.effective_compute_type,
        auto_languages=settings.auto_languages,
        error=transcriber.load_error,
    )


@app.post("/transcribe", response_model=TranscribeResponse)
async def transcribe(request: Request, language: str = "auto", context: str = "", sample_rate: int = SAMPLE_RATE):
    """Transcribe one chunk of audio. Body: raw PCM, 16-bit little-endian, mono, 16 kHz."""
    if sample_rate != SAMPLE_RATE:
        raise ServiceError(400, "UNSUPPORTED_SAMPLE_RATE", f"Audio must be {SAMPLE_RATE} Hz (got {sample_rate}).")

    body = await request.body()
    max_bytes = settings.max_audio_seconds * SAMPLE_RATE * 2
    if len(body) > max_bytes:
        raise ServiceError(413, "AUDIO_TOO_LONG", f"Audio is longer than {settings.max_audio_seconds} seconds.")
    if len(body) % 2:
        raise ServiceError(400, "INVALID_AUDIO", "Audio must be 16-bit PCM (an even number of bytes).")
    if len(body) < MIN_AUDIO_SECONDS * SAMPLE_RATE * 2:
        raise ServiceError(400, "AUDIO_TOO_SHORT", f"Audio must be at least {MIN_AUDIO_SECONDS} seconds.")

    audio = np.frombuffer(body, dtype="<i2").astype(np.float32) / 32768.0

    def work():
        return transcriber.transcribe(audio, transcriber.normalize_language(language), context)

    return await run_in_threadpool(work)
