"""Send a WAV file to the running speech service and print the result.

    python tools\send_wav.py sample.wav            # auto-detect language
    python tools\send_wav.py sample.wav hi         # force Hindi

The WAV must be 16-bit PCM. It is converted to 16 kHz mono here (standard library only).
"""
import array
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
import wave

URL = "http://127.0.0.1:8000"


def load_16k_mono(path: str) -> bytes:
    with wave.open(path, "rb") as w:
        if w.getsampwidth() != 2:
            sys.exit("Only 16-bit PCM WAV files are supported.")
        channels, rate = w.getnchannels(), w.getframerate()
        samples = array.array("h", w.readframes(w.getnframes()))
    if channels > 1:
        samples = array.array("h", (sum(samples[i:i + channels]) // channels for i in range(0, len(samples), channels)))
    if rate != 16000:  # simple linear resampling is fine for a quick test
        n = int(len(samples) * 16000 / rate)
        samples = array.array("h", (samples[min(len(samples) - 1, int(i * rate / 16000))] for i in range(n)))
    return samples.tobytes()


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    language = sys.argv[2] if len(sys.argv) > 2 else "auto"
    req = urllib.request.Request(
        f"{URL}/transcribe?{urllib.parse.urlencode({'language': language})}",
        data=load_16k_mono(sys.argv[1]),
        headers={"Content-Type": "application/octet-stream"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as res:
            print(json.dumps(json.load(res), ensure_ascii=False, indent=2))
    except urllib.error.HTTPError as err:
        print(err.code, err.read().decode("utf-8"))
    except urllib.error.URLError as err:
        sys.exit(f"Cannot reach the speech service at {URL}: {err.reason}")


if __name__ == "__main__":
    main()
