"""Thin wrapper around faster-whisper: loading, language choice, transcription."""
import logging
import threading
import time

import numpy as np

from .config import SAMPLE_RATE, Settings
from .errors import ServiceError

log = logging.getLogger("speechflow.transcriber")

CONTEXT_CHARS = 120  # how much earlier text we pass to Whisper as context


class Transcriber:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.model = None
        self.loading = False
        self.load_error: str | None = None
        self._lock = threading.Lock()  # one inference at a time: the model is not thread-safe

    # ---------------------------------------------------------------- loading
    @property
    def ready(self) -> bool:
        return self.model is not None

    def load(self) -> None:
        """Load the model. Never raises: failures are stored so /health can report them."""
        self.loading = True
        s = self.settings
        try:
            from faster_whisper import WhisperModel  # imported here so the API starts even if it is broken

            log.info("Loading Whisper model '%s' (%s, %s)...", s.model, s.device, s.effective_compute_type)
            self.model = WhisperModel(
                s.model,
                device=s.device,
                compute_type=s.effective_compute_type,
                download_root=s.model_dir,
            )
            self.load_error = None
            log.info("Model ready.")
        except Exception as exc:  # noqa: BLE001 - we want to report any failure
            self.model = None
            self.load_error = f"{type(exc).__name__}: {exc}"
            log.error("Could not load model: %s", self.load_error)
        finally:
            self.loading = False

    # --------------------------------------------------------------- language
    def normalize_language(self, language: str | None) -> str | None:
        """Return None for auto-detect, or a validated Whisper language code."""
        code = (language or "auto").strip().lower()
        if code in {"", "auto"}:
            return None
        supported = getattr(self.model, "supported_languages", None)
        if supported and code not in supported:
            raise ServiceError(400, "UNSUPPORTED_LANGUAGE", f"'{code}' is not a language Whisper supports.")
        return code

    def _detect_language(self, audio: np.ndarray) -> tuple[str | None, float]:
        """Pick the most likely language, optionally only among AUTO_DETECT_LANGUAGES."""
        allowed = set(self.settings.auto_languages)
        if not allowed:
            return None, 0.0  # let Whisper detect among every language
        _, _, probs = self.model.detect_language(audio)
        candidates = [(lang, p) for lang, p in probs if lang in allowed]
        if not candidates:
            return None, 0.0
        total = sum(p for _, p in candidates) or 1.0
        lang, p = max(candidates, key=lambda item: item[1])
        return lang, p / total  # probability relative to the allowed languages

    def _build_prompt(self, language: str | None, context: str) -> str | None:
        parts = []
        example = self.settings.code_switch_prompts.get(language or "")
        if example:
            parts.append(example)
        context = context.strip()[-CONTEXT_CHARS:]
        if context:
            parts.append(context)
        return " ".join(parts) or None

    # ---------------------------------------------------------- transcription
    def transcribe(self, audio: np.ndarray, language: str | None, context: str = "") -> dict:
        if not self.ready:
            if self.load_error:
                raise ServiceError(503, "MODEL_LOAD_FAILED", f"The Whisper model failed to load: {self.load_error}")
            raise ServiceError(503, "MODEL_LOADING", "The Whisper model is still loading. Try again in a moment.")

        started = time.perf_counter()
        with self._lock:
            try:
                lang, lang_prob = (language, 1.0) if language else self._detect_language(audio)
                segments_iter, info = self.model.transcribe(
                    audio,
                    language=lang,                    # None => Whisper detects it itself
                    task="transcribe",                # never "translate": keep the spoken language
                    beam_size=self.settings.beam_size,
                    temperature=0.0,
                    word_timestamps=True,
                    vad_filter=True,                  # skip silence, avoids made-up text
                    vad_parameters={"min_silence_duration_ms": 500},
                    condition_on_previous_text=False,
                    initial_prompt=self._build_prompt(lang, context),
                )
                segments, words = [], []
                for seg in segments_iter:  # generator: decoding actually happens here
                    segments.append({"start": round(seg.start, 3), "end": round(seg.end, 3), "text": seg.text.strip()})
                    for w in seg.words or []:
                        words.append(
                            {"word": w.word, "start": round(w.start, 3), "end": round(w.end, 3),
                             "probability": round(float(w.probability), 4)}
                        )
            except ServiceError:
                raise
            except Exception as exc:  # noqa: BLE001
                log.exception("Inference failed")
                raise ServiceError(500, "INFERENCE_FAILED", f"Transcription failed: {type(exc).__name__}: {exc}") from exc

        if lang is None:  # unrestricted auto-detect: use what Whisper found
            lang, lang_prob = info.language, float(info.language_probability)

        elapsed = time.perf_counter() - started
        seconds = len(audio) / SAMPLE_RATE
        return {
            "text": " ".join(s["text"] for s in segments).strip(),
            "language": lang,
            "language_probability": round(lang_prob, 4),
            "segments": segments,
            "words": words,
            "processing": {
                "model": self.settings.model,
                "device": self.settings.device,
                "compute_type": self.settings.effective_compute_type,
                "audio_seconds": round(seconds, 3),
                "inference_ms": int(elapsed * 1000),
                "realtime_factor": round(elapsed / seconds, 3) if seconds else 0.0,
            },
        }
