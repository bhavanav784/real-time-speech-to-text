"""Start the speech service:  python run.py"""
import os

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")  # harmless warning on Windows

import uvicorn  # noqa: E402

from app.config import load_settings  # noqa: E402

if __name__ == "__main__":
    s = load_settings()
    uvicorn.run("app.main:app", host=s.host, port=s.port, log_level="info")
