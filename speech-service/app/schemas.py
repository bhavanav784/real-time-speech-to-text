from pydantic import BaseModel


class Word(BaseModel):
    word: str          # includes Whisper's leading space, e.g. " weather"
    start: float       # seconds from the start of the audio sent
    end: float
    probability: float


class Segment(BaseModel):
    start: float
    end: float
    text: str


class Processing(BaseModel):
    model: str
    device: str
    compute_type: str
    audio_seconds: float
    inference_ms: int
    realtime_factor: float  # inference time / audio time; below 1.0 keeps up with live speech


class TranscribeResponse(BaseModel):
    text: str
    language: str               # detected (auto) or requested language code, e.g. "hi"
    language_probability: float
    segments: list[Segment]
    words: list[Word]
    processing: Processing


class HealthResponse(BaseModel):
    status: str                 # "ok" | "loading" | "error"
    ready: bool
    model: str
    device: str
    compute_type: str
    auto_languages: list[str]
    error: str | None = None
