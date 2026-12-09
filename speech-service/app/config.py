"""Settings read from environment variables (and an optional .env file)."""
import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()

SAMPLE_RATE = 16000  # Whisper works on 16 kHz mono audio

# Short mixed-language examples. Whisper treats the prompt as "earlier text in this
# recording", so it tends to keep English words in Latin script inside Hindi/Kannada
# sentences. This is a nudge, not a guarantee.
DEFAULT_CODE_SWITCH_PROMPTS = {
    "hi": "आज weather बहुत अच्छा है, so let's go outside. मुझे this project बहुत interesting लगता है.",
    "kn": "ನಾನು today college ಗೆ ಹೋಗಬೇಕು. ನಾಳೆ meeting ಇದೆ, please send me the agenda.",
}


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    return default if value is None or value == "" else value.strip().lower() in {"1", "true", "yes", "on"}


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name) or default)
    except ValueError:
        return default


def _list(name: str, default: str) -> list[str]:
    raw = os.getenv(name)
    raw = default if raw is None else raw
    return [item.strip().lower() for item in raw.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    host: str = "127.0.0.1"
    port: int = 8000
    model: str = "small"
    device: str = "cpu"
    compute_type: str = ""
    model_dir: str | None = None
    beam_size: int = 1
    auto_languages: list[str] = field(default_factory=lambda: ["en", "hi", "kn"])
    code_switch_prompts: dict[str, str] = field(default_factory=dict)
    max_audio_seconds: int = 30

    @property
    def effective_compute_type(self) -> str:
        if self.compute_type:
            return self.compute_type
        return "float16" if self.device == "cuda" else "int8"


def load_settings() -> Settings:
    prompts: dict[str, str] = {}
    if _bool("CODE_SWITCH_PROMPTS", True):
        for code, default in DEFAULT_CODE_SWITCH_PROMPTS.items():
            prompts[code] = os.getenv(f"CODE_SWITCH_PROMPT_{code.upper()}") or default
    return Settings(
        host=os.getenv("SPEECH_HOST") or "127.0.0.1",
        port=_int("SPEECH_PORT", 8000),
        model=os.getenv("WHISPER_MODEL") or "small",
        device=(os.getenv("WHISPER_DEVICE") or "cpu").lower(),
        compute_type=os.getenv("WHISPER_COMPUTE_TYPE") or "",
        model_dir=os.getenv("WHISPER_MODEL_DIR") or None,
        beam_size=max(1, _int("WHISPER_BEAM_SIZE", 1)),
        auto_languages=_list("AUTO_DETECT_LANGUAGES", "en,hi,kn"),
        code_switch_prompts=prompts,
        max_audio_seconds=max(1, _int("MAX_AUDIO_SECONDS", 30)),
    )
