# SpeechFlow speech service

A small FastAPI service that runs [Faster-Whisper](https://github.com/SYSTRAN/faster-whisper) (multilingual
Whisper) and turns audio into text. The Express backend calls it; the browser never talks to it directly.

- Automatic language detection (restricted to `AUTO_DETECT_LANGUAGES`, default English, Hindi, Kannada),
  or any Whisper language code chosen by the user.
- Mixed-language speech (Hindi-English, Kannada-English): Whisper gets a short mixed-language example as context.
- Returns text, detected language, language probability, segments, word timestamps and timing information.
- JSON errors with a stable `error.code` for every failure (bad audio, model still loading, model failed, ...).

## Requirements

- Windows 10/11, **Python 3.10, 3.11 or 3.12** (3.12 recommended), about 1 GB of free disk space.
- Internet access on the **first start only**: the model (about 500 MB for `small`) is downloaded once.

## Install and run (PowerShell)

```powershell
cd speech-service
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
# If PowerShell refuses to run the script:  Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env      # optional: edit to change model, languages, port
python run.py
```

The service listens on `http://127.0.0.1:8000`. The first start downloads the model; until it finishes,
`/health` reports `"status": "loading"`. Check it:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

`"status": "ok"` and `"ready": true` mean it is ready. `"status": "error"` shows why the model failed to load
(usually no internet on first start).

## Configuration (environment variables or `.env`)

| Variable | Default | Meaning |
|---|---|---|
| `SPEECH_HOST` / `SPEECH_PORT` | `127.0.0.1` / `8000` | Where the service listens |
| `WHISPER_MODEL` | `small` | `tiny`, `base`, `small`, `medium`, `large-v3` (multilingual) |
| `WHISPER_DEVICE` | `cpu` | `cpu` or `cuda` |
| `WHISPER_COMPUTE_TYPE` | automatic | `int8` on CPU, `float16` on CUDA |
| `WHISPER_MODEL_DIR` | HF cache | Where models are stored |
| `WHISPER_BEAM_SIZE` | `1` | Higher = slightly more accurate, slower |
| `AUTO_DETECT_LANGUAGES` | `en,hi,kn` | Auto-detect chooses only among these. Empty = all languages |
| `CODE_SWITCH_PROMPTS` | `1` | Mixed-language prompt for Hindi and Kannada. `0` = off |
| `MAX_AUDIO_SECONDS` | `30` | Longest audio accepted per request |

`base` is faster but clearly less accurate for Hindi and Kannada; `small` is the recommended minimum.

## API

`GET /health` returns `status` (`ok` / `loading` / `error`), `ready`, `model`, `device`, `compute_type`, `auto_languages`, `error`.

`POST /transcribe?language=auto&context=` with the body = raw **16 kHz, mono, 16-bit little-endian PCM**
(`Content-Type: application/octet-stream`). `language` is `auto` or a Whisper code (`hi`, `en`, `kn`, ...);
`context` is optional earlier text.

```json
{
  "text": "आज weather बहुत अच्छा है",
  "language": "hi",
  "language_probability": 0.97,
  "segments": [{"start": 0.0, "end": 2.1, "text": "आज weather बहुत अच्छा है"}],
  "words": [{"word": " आज", "start": 0.0, "end": 0.4, "probability": 0.93}],
  "processing": {"model": "small", "device": "cpu", "compute_type": "int8",
                 "audio_seconds": 2.5, "inference_ms": 1200, "realtime_factor": 0.48}
}
```

`realtime_factor` below 1.0 means the machine keeps up with live speech. Errors look like
`{"error": {"code": "MODEL_LOADING", "message": "..."}}`. Codes: `INVALID_REQUEST`, `UNSUPPORTED_SAMPLE_RATE`,
`UNSUPPORTED_LANGUAGE`, `INVALID_AUDIO`, `AUDIO_TOO_SHORT` (400); `AUDIO_TOO_LONG` (413);
`MODEL_LOADING`, `MODEL_LOAD_FAILED` (503); `INFERENCE_FAILED`, `INTERNAL_ERROR` (500).

## Try it without the app

```powershell
python tools\send_wav.py sample.wav        # auto-detect the language
python tools\send_wav.py sample.wav hi     # force Hindi
```

## Tests

```powershell
pip install -r requirements-dev.txt
python -m pytest
```

The tests use a stand-in model, so they check validation, language handling, prompts and error handling, not
Whisper's accuracy (that needs a real model and real recordings).

## Troubleshooting

- **`/health` stays `loading`**: the first start is downloading the model. Watch the console. Needs internet.
- **`/health` says `error`**: read the message. Behind a company proxy, set `HTTPS_PROXY`, or download the model
  once elsewhere and point `WHISPER_MODEL_DIR` to it.
- **Port 8000 already used**: set `SPEECH_PORT` here and `SPEECH_SERVICE_URL` in `backend\.env` to match.
- **Slow (realtime_factor above 1)**: use a smaller model, or lower `STREAM_MAX_WINDOW_SECONDS` in the backend.
