"""Local server for the Clinic Calling System with Microsoft Yasmin (Malay) voice.

Serves the app's static files and adds:
  GET /tts/health          -> 200 "ok" (lets the page detect the helper)
  GET /tts?text=...&rate=1 -> audio/mpeg spoken by ms-MY-YasminNeural

Yasmin is fetched from Microsoft Edge's online voice service through the
unofficial `edge-tts` package, so it needs internet access and may stop
working if Microsoft changes that service. The page falls back to the
browser's own voices when this helper is unavailable.

Run:  python server.py            (then open http://127.0.0.1:8080/)
"""

import asyncio
import functools
import http.server
import os
import sys
from urllib.parse import parse_qs, urlparse

import edge_tts

HOST = "127.0.0.1"
PORT = int(os.environ.get("PORT", "8080"))
VOICE = "ms-MY-YasminNeural"
MAX_TEXT = 500
ROOT = os.path.dirname(os.path.abspath(__file__))


async def _synthesize(text: str, rate: str) -> bytes:
    audio = bytearray()
    async for chunk in edge_tts.Communicate(text, VOICE, rate=rate).stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
    return bytes(audio)


@functools.lru_cache(maxsize=128)
def synthesize(text: str, rate: str) -> bytes:
    return asyncio.run(_synthesize(text, rate))


def to_edge_rate(value: str) -> str:
    """Convert the page's rate slider (0.5-2.0) to edge-tts format (e.g. '+20%')."""
    try:
        rate = float(value)
    except ValueError:
        rate = 1.0
    rate = min(max(rate, 0.5), 2.0)
    percent = round((rate - 1.0) * 100)
    return f"{percent:+d}%"


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/tts/health":
            return self._send(200, b"ok", "text/plain")
        if url.path == "/tts":
            return self._tts(parse_qs(url.query))
        if url.path.endswith(".py"):
            return self._send(404, b"Not found", "text/plain")
        return super().do_GET()

    def _tts(self, query):
        text = (query.get("text") or [""])[0].strip()
        if not text or len(text) > MAX_TEXT:
            return self._send(400, b"text must be 1-500 characters", "text/plain")
        try:
            audio = synthesize(text, to_edge_rate((query.get("rate") or ["1"])[0]))
        except Exception as exc:  # network down, service changed, etc.
            self.log_error("Yasmin TTS failed: %s", exc)
            return self._send(502, b"TTS failed", "text/plain")
        if not audio:
            return self._send(502, b"TTS returned no audio", "text/plain")
        self._send(200, audio, "audio/mpeg")

    def _send(self, status, body, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


def main():
    server = http.server.ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"Clinic Calling System: http://{HOST}:{PORT}/  (voice: {VOICE})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
