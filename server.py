"""Server for the Clinic Calling System: Microsoft's Malay voices and the shared queue.

Serves the app's static files and adds:
  GET /tts/health          -> 200 "ok" (lets the page detect the helper)
  GET /tts?text=...&rate=1&voice=yasmin|osman
                           -> audio/mpeg spoken by ms-MY-YasminNeural (female,
                              the default) or ms-MY-OsmanNeural (male)

The voices are fetched from Microsoft Edge's online voice service through the
unofficial `edge-tts` package, so it needs internet access and may stop
working if Microsoft changes that service. The page falls back to the
browser's own voices when this helper is unavailable.

Run:  python server.py            (then open http://127.0.0.1:8080/)

With --shared it also holds one queue for several staff PCs (see shared.py) and
answers the other PCs on the clinic network:
  GET  /api/state, /api/events (live updates), /api/info
  POST /api/call, /api/recall, /api/outcome, /api/announce, /api/settings, /api/reset

There are no passwords: use it on the staff network only.
"""

import argparse
import asyncio
import functools
import http.server
import ipaddress
import json
import os
import socket
import sys
import threading
import time
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
if ROOT not in sys.path:  # the Python that the installer adds leaves it out
    sys.path.insert(0, ROOT)

from shared import Refused, SharedQueue

try:
    import edge_tts
except ImportError:  # the shared queue and the recorded voice work without it
    edge_tts = None

PORT = int(os.environ.get("PORT", "8080"))
VOICES = {
    "yasmin": "ms-MY-YasminNeural",
    "osman": "ms-MY-OsmanNeural",
}
DEFAULT_VOICE = "yasmin"
MAX_TEXT = 500
MAX_BODY = 64 * 1024
APP_FILES = (".html", ".css", ".js", ".json", ".txt")
APP_FOLDERS = ("assets", "deploy")


async def _synthesize(text: str, rate: str, voice: str) -> bytes:
    audio = bytearray()
    async for chunk in edge_tts.Communicate(text, voice, rate=rate).stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
    return bytes(audio)


@functools.lru_cache(maxsize=128)
def synthesize(text: str, rate: str, voice: str) -> bytes:
    return asyncio.run(_synthesize(text, rate, voice))


def to_edge_rate(value: str) -> str:
    """Convert the page's rate slider (0.5-2.0) to edge-tts format (e.g. '+20%')."""
    try:
        rate = float(value)
    except ValueError:
        rate = 1.0
    rate = min(max(rate, 0.5), 2.0)
    percent = round((rate - 1.0) * 100)
    return f"{percent:+d}%"


def lan_addresses():
    """This PC's addresses on the clinic network, the one in use first."""
    found = []
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 9))  # sends nothing; only picks the network card
            found.append(s.getsockname()[0])
    except OSError:
        pass
    try:
        found += socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass
    return [a for a in dict.fromkeys(found) if not a.startswith(("127.", "169.254."))]


class Handler(http.server.SimpleHTTPRequestHandler):
    queue = None  # the SharedQueue, with --shared

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path.startswith("/api/"):
            return self._api_get(url)
        if url.path == "/config.js" and self.queue:
            config = json.dumps({"offline": edge_tts is None, "shared": True})
            return self._send(200, f"window.CLINIC_CONFIG = {config};".encode(), "text/javascript")
        if url.path.startswith("/tts") and edge_tts is None:
            return self._send(404, b"The online voices are not installed", "text/plain")
        if url.path == "/tts/health":
            return self._send(200, b"ok", "text/plain")
        if url.path == "/tts":
            return self._tts(parse_qs(url.query))
        return super().do_GET()

    def send_head(self):
        # Only the app itself: not .git, the Python files or folder listings
        path = os.path.relpath(self.translate_path(self.path), ROOT).replace(os.sep, "/")
        parts = path.split("/")
        in_app = path == "." or (len(parts) == 1 and path.endswith(APP_FILES)) or (
            len(parts) > 1 and parts[0] in APP_FOLDERS)
        if not in_app or any(p.startswith(".") for p in parts if p != "."):
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)

    # ---- Shared queue ----

    def _api_allowed(self):
        """Only pages opened from this server, by address or by this PC's name."""
        if not self.queue:
            self._send(404, b"Not found", "text/plain")
            return False
        host = (urlparse(f"//{self.headers.get('Host', '')}").hostname or "").lower()
        try:
            ipaddress.ip_address(host)
        except ValueError:
            name = socket.gethostname().lower()
            if host not in ("localhost", name, f"{name}.local"):
                self._json(403, {"error": "bad_host"})
                return False
        return True

    def _json(self, status, body):
        text = body if isinstance(body, str) else json.dumps(body)
        self._send(status, text.encode(), "application/json")

    def _api_get(self, url):
        if not self._api_allowed():
            return None
        if url.path == "/api/state":
            return self._json(200, self.queue.state_json())
        if url.path == "/api/info":
            port = self.server.server_address[1]
            return self._json(200, {"addresses": [f"http://{a}:{port}/" for a in lan_addresses()]})
        if url.path == "/api/events":
            return self._events(parse_qs(url.query))
        return self._json(404, {"error": "not_found"})

    def _events(self, query):
        value = lambda key: (query.get(key) or [""])[0][:60]
        role = value("role") if value("role") in ("staff", "speaker") else "display"
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self._cache_header_sent = True
        self.close_connection = True
        connection = None
        try:
            self.end_headers()
            self.wfile.write(b"retry: 2000\n\n")
            connection = self.queue.connect(role, value("pc"), value("page"), value("staff"))
            for state in self.queue.follow(connection):
                self.wfile.write(f"data: {state}\n\n".encode() if state else b"event: ping\ndata:\n\n")
        except OSError:
            pass  # the page was closed
        finally:
            if connection:
                self.queue.disconnect(connection)

    def do_POST(self):
        if not self._api_allowed():
            return None
        try:
            # Other websites can't send this type here without permission
            if self.headers.get_content_type() != "application/json":
                raise Refused("bad_request", 415)
            length = int(self.headers.get("Content-Length") or 0)
            if not 0 < length <= MAX_BODY:
                raise Refused("bad_request", 413)
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict):
                raise Refused("bad_request", 400)
            get, path = body.get, urlparse(self.path).path
            if path == "/api/call":
                self.queue.call(get("staff"), get("number"), get("name"), get("counter"))
            elif path == "/api/recall":
                self.queue.recall(get("staff"), get("id"))
            elif path == "/api/outcome":
                self.queue.outcome(get("staff"), get("id"), get("outcome"))
            elif path == "/api/announce":
                self.queue.announced(get("page"), get("id"), get("event"))
            elif path == "/api/settings":
                self.queue.save_settings(get("display"), get("voice"))
            elif path == "/api/reset":
                self.queue.reset()
            else:
                raise Refused("not_found", 404)
        except Refused as refused:
            return self._json(refused.status, refused.body)
        except ValueError:
            return self._json(400, {"error": "bad_request"})
        return self._json(200, self.queue.state_json())

    def log_request(self, code="-", size="-"):
        # Shared: the log is kept in a file, and addresses can hold patient names
        if not self.queue:
            super().log_request(code, size)

    def _tts(self, query):
        text = (query.get("text") or [""])[0].strip()
        if not text or len(text) > MAX_TEXT:
            return self._send(400, b"text must be 1-500 characters", "text/plain")
        voice_id = (query.get("voice") or [DEFAULT_VOICE])[0].strip().lower()
        voice = VOICES.get(voice_id)
        if not voice:
            return self._send(400, b"unknown voice", "text/plain")
        try:
            audio = synthesize(text, to_edge_rate((query.get("rate") or ["1"])[0]), voice)
        except Exception as exc:  # network down, service changed, etc.
            self.log_error("%s TTS failed: %s", voice, exc)
            return self._send(502, b"TTS failed", "text/plain")
        if not audio:
            return self._send(502, b"TTS returned no audio", "text/plain")
        self._send(200, audio, "audio/mpeg")

    def end_headers(self):
        # Always check for a newer file, so an updated app shows straight away
        if not self._cache_header_sent:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    _cache_header_sent = False

    def _send(self, status, body, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._cache_header_sent = True
        try:
            self.end_headers()
            self.wfile.write(body)
        except ConnectionError:
            pass  # the page stopped waiting for a slow voice


class Server(http.server.ThreadingHTTPServer):
    # A page opens many files at once (voice clips too); the default queue of 5
    # can refuse some of them
    request_queue_size = 64
    daemon_threads = True
    # On Windows "reuse" lets two servers take the same port
    allow_reuse_address = os.name != "nt"


def port_in_use(port):
    with socket.socket() as s:
        s.settimeout(1)
        return s.connect_ex(("127.0.0.1", port)) == 0


def default_data_dir():
    return os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "ClinicCalling", "server")


def start_shared_queue(data_dir):
    os.makedirs(data_dir, exist_ok=True)
    if sys.stderr is None:  # started without a window
        sys.stdout = sys.stderr = open(os.path.join(data_dir, "server.log"), "w", encoding="utf-8", buffering=1)
    Handler.queue = SharedQueue(os.path.join(data_dir, "queue.db"))

    def ticker():
        while True:
            time.sleep(2)
            try:
                Handler.queue.tick()
            except Exception as exc:  # e.g. disk full: try again
                print(f"Shared queue: {exc}", file=sys.stderr)

    threading.Thread(target=ticker, daemon=True).start()


def main():
    parser = argparse.ArgumentParser(description="Clinic Calling System server")
    parser.add_argument("--shared", action="store_true", help="one queue for several staff PCs on the clinic network")
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--data", default=default_data_dir(), help="folder for the shared queue")
    args = parser.parse_args()

    if port_in_use(args.port):
        if sys.stderr:
            print(f"Port {args.port} is already in use. Is the server already running?", file=sys.stderr)
        return 1
    if args.shared:
        start_shared_queue(args.data)
    server = Server(("0.0.0.0" if args.shared else "127.0.0.1", args.port), Handler)
    print(f"Clinic Calling System: http://localhost:{args.port}/"
          f"  (voices: {', '.join(VOICES.values()) if edge_tts else 'recorded only'})")
    if args.shared:
        for address in lan_addresses():
            print(f"Other staff PCs open:  http://{address}:{args.port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
