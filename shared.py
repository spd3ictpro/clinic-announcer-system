"""Shared queue: several staff PCs calling to the same waiting area.

One SQLite file holds today's calls, the announcements waiting to be spoken and
the settings every PC uses. All changes go through one lock, so two staff
calling the same number at the same moment can't both succeed.

Only one page speaks: the patient display with its sound on that connected
first. It takes announcements one by one, so voices never overlap.
"""

import contextlib
import datetime
import json
import secrets
import sqlite3
import threading
import time

LIST_MAX = 100          # calls sent to the pages; every number of the day is still checked
RECENT_MAX = 3          # earlier calls on the patient display
SPEAKER_GRACE = 10      # seconds a reloading display may be away before calls are refused
ANNOUNCE_EXPIRES = 120  # a call that waited this long for a display is not announced any more
CARRY_OVER = 2 * 3600   # patients still being called at midnight are kept this long
HEARTBEAT = 5

DISPLAY_KEYS = {"callMode", "showQueueNumber", "useRoom", "rooms", "cooldown"}
VOICE_KEYS = {"voice", "voiceEn", "recordedMoved", "announceLang", "volume", "chimeVolume", "rate"}
DEFAULT_SETTINGS = {
    "display": {"callMode": "number", "useRoom": False},
    "voice": {"recordedMoved": True},
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    ticket INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    counter TEXT NOT NULL,
    staff TEXT NOT NULL,
    status TEXT NOT NULL,           -- current, done, arrived, cna
    call_count INTEGER NOT NULL,
    last_called REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    call_id INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
    state TEXT NOT NULL,            -- waiting, playing, done, missed
    page TEXT NOT NULL DEFAULT '',  -- the display that is speaking it
    created REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""


class Refused(Exception):
    """A request that can't be done now. The page turns `code` into a message."""

    def __init__(self, code, status=409, **info):
        super().__init__(code)
        self.status = status
        self.body = {"error": code, **info}


def today():
    return datetime.date.today().isoformat()


def clean(value, limit):
    if value is None:
        return ""
    if not isinstance(value, str):
        raise Refused("bad_request", 400)
    return " ".join(value.split()).upper()[:limit]


def clean_id(value):
    if isinstance(value, bool) or not isinstance(value, int) or abs(value) > 2 ** 53:
        raise Refused("bad_request", 400)
    return value


class SharedQueue:
    def __init__(self, path):
        self.changed = threading.Condition()
        self.boot = secrets.token_hex(4)  # tells the pages the server restarted
        self.version = 1
        self.connections = []
        self.speaker_lost = 0.0
        self.was_ready = False
        self.cached = (0, "")

        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.execute("PRAGMA secure_delete = ON")  # yesterday's names don't linger in the file
        self.db.executescript(SCHEMA)
        self.tick()

    # ---- Changes ----

    @contextlib.contextmanager
    def _change(self):
        with self.changed:
            self.db.execute("BEGIN IMMEDIATE")
            try:
                self._prune()
                yield self.db
            except BaseException:
                self.db.execute("ROLLBACK")
                raise
            self.db.execute("COMMIT")
            self._notify()

    def _notify(self):
        self.version += 1
        self.changed.notify_all()

    def _prune(self):
        """Each day starts empty, apart from patients being called over midnight."""
        return self.db.execute(
            "DELETE FROM calls WHERE day <> ? AND NOT (status = 'current' AND last_called > ?)",
            (today(), time.time() - CARRY_OVER)).rowcount

    def tick(self):
        """Things that change with time only; run every few seconds."""
        with self.changed:
            ready = self._ready()
            if self._prune() or ready != self.was_ready:
                self.was_ready = ready
                self._notify()

    def call(self, staff, number, name, counter):
        staff, name, counter = clean(staff, 20), clean(name, 60), clean(counter, 30)
        if number is not None and not 1 <= clean_id(number) <= 9999:
            raise Refused("bad_request", 400)
        if not staff or (number is None and not name):
            raise Refused("bad_request", 400)
        with self._change() as db:
            self._need_speaker()
            if number is None:
                number = db.execute("SELECT COALESCE(MAX(ticket), 0) + 1 FROM calls").fetchone()[0]
            else:
                used = db.execute("SELECT staff FROM calls WHERE ticket = ?", (number,)).fetchone()
                if used:
                    raise Refused("number_taken", number=number, staff=used["staff"])
            self._finish_current(staff)
            call_id = db.execute(
                "INSERT INTO calls (day, ticket, name, counter, staff, status, call_count, last_called)"
                " VALUES (?, ?, ?, ?, ?, 'current', 1, ?)",
                (today(), number, name, counter, staff, time.time())).lastrowid
            self._announce(call_id)

    def recall(self, staff, call_id):
        staff, call_id = clean(staff, 20), clean_id(call_id)
        if not staff:
            raise Refused("bad_request", 400)
        with self._change() as db:
            self._need_speaker()
            call = db.execute("SELECT * FROM calls WHERE id = ?", (call_id,)).fetchone()
            if not call:
                raise Refused("gone", 404)
            mine = call["status"] == "current" and call["staff"] == staff
            # Someone who closed the page without finishing doesn't block the patient
            if call["status"] == "current" and not mine and self._online(call["staff"]):
                raise Refused("served_by", staff=call["staff"])
            if db.execute("SELECT 1 FROM announcements WHERE call_id = ? AND state IN ('waiting', 'playing')",
                          (call_id,)).fetchone():
                raise Refused("still_announcing")
            if not mine:
                self._finish_current(staff)
            db.execute("UPDATE calls SET staff = ?, status = 'current', call_count = call_count + 1,"
                       " last_called = ? WHERE id = ?", (staff, time.time(), call_id))
            self._announce(call_id)

    def outcome(self, staff, call_id, outcome):
        staff, call_id = clean(staff, 20), clean_id(call_id)
        if outcome not in ("arrived", "cna"):
            raise Refused("bad_request", 400)
        with self._change() as db:
            done = db.execute("UPDATE calls SET status = ? WHERE id = ? AND staff = ? AND status = 'current'",
                              (outcome, call_id, staff)).rowcount
            if not done:
                raise Refused("not_yours")
            db.execute("DELETE FROM announcements WHERE call_id = ? AND state = 'waiting'", (call_id,))

    def announced(self, page, announcement_id, event):
        """The speaking display starts or finishes an announcement."""
        announcement_id = clean_id(announcement_id)
        with self._change() as db:
            if event == "start":
                if not page or page != self._speaker():
                    raise Refused("not_speaker")
                if not db.execute("UPDATE announcements SET state = 'playing', page = ?"
                                  " WHERE id = ? AND state = 'waiting'", (page, announcement_id)).rowcount:
                    raise Refused("gone")
            elif event == "done":
                db.execute("UPDATE announcements SET state = 'done' WHERE id = ? AND state = 'playing'"
                           " AND page = ?", (announcement_id, page))
            else:
                raise Refused("bad_request", 400)

    def save_settings(self, display=None, voice=None):
        with self._change() as db:
            for key, patch, allowed in (("display", display, DISPLAY_KEYS), ("voice", voice, VOICE_KEYS)):
                if patch is None:
                    continue
                if not isinstance(patch, dict):
                    raise Refused("bad_request", 400)
                value = {**self._settings(key), **{k: v for k, v in patch.items() if k in allowed}}
                db.execute("INSERT INTO settings (key, value) VALUES (?, ?)"
                           " ON CONFLICT (key) DO UPDATE SET value = excluded.value", (key, json.dumps(value)))

    def reset(self):
        with self._change() as db:
            db.execute("DELETE FROM calls")

    def _finish_current(self, staff):
        self.db.execute("UPDATE calls SET status = 'done' WHERE staff = ? AND status = 'current'", (staff,))

    def _announce(self, call_id):
        self.db.execute("INSERT INTO announcements (call_id, state, created) VALUES (?, 'waiting', ?)",
                        (call_id, time.time()))

    # ---- Connected pages ----

    def connect(self, role, pc, page, staff):
        connection = {"role": role, "pc": pc, "page": page, "staff": clean(staff, 20)}
        with self.changed:
            if role == "speaker":
                # A reloaded display takes over from its old self straight away
                for other in self.connections:
                    if other["role"] == "speaker" and other["pc"] == pc and other["page"] != page:
                        other["role"] = "display"
            self.connections.append(connection)
            self._settle()
        return connection

    def disconnect(self, connection):
        with self.changed:
            had_speaker = self._speaker()
            self.connections.remove(connection)
            if had_speaker and not self._speaker():
                self.speaker_lost = time.monotonic()
            self._settle()

    def _settle(self):
        """After pages come and go: give an unfinished announcement to the new speaker."""
        speaker = self._speaker()
        if speaker:
            self.db.execute("UPDATE announcements SET state = 'waiting', page = ''"
                            " WHERE state = 'playing' AND page <> ?", (speaker,))
            # Not a flood of old calls when the display was closed for a while
            if not self.was_ready:
                self.db.execute("UPDATE announcements SET state = 'missed' WHERE state = 'waiting' AND created < ?",
                                (time.time() - ANNOUNCE_EXPIRES,))
        self.was_ready = self._ready()
        self._notify()

    def _speaker(self):
        return next((c["page"] for c in self.connections if c["role"] == "speaker"), None)

    def _ready(self):
        return bool(self._speaker()) or (
            self.speaker_lost > 0 and time.monotonic() - self.speaker_lost < SPEAKER_GRACE)

    def _need_speaker(self):
        if not self._ready():
            raise Refused("no_speaker")

    def _online(self, staff):
        return any(c["role"] == "staff" and c["staff"] == staff for c in self.connections)

    def follow(self, connection):
        """Yields the state whenever it changes, and None as a heartbeat."""
        seen = 0
        while True:
            with self.changed:
                self.changed.wait_for(lambda: self.version != seen, timeout=HEARTBEAT)
                text = self.state_json() if self.version != seen else None
                seen = self.version
            yield text

    # ---- What the pages show ----

    def _settings(self, key):
        row = self.db.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
        return json.loads(row["value"]) if row else dict(DEFAULT_SETTINGS[key])

    def state_json(self):
        with self.changed:
            if self.cached[0] != self.version:
                self.cached = (self.version, json.dumps(self._state()))
            return self.cached[1]

    def _state(self):
        db = self.db
        waiting = [r["call_id"] for r in db.execute(
            "SELECT call_id FROM announcements WHERE state = 'waiting' ORDER BY id")]
        latest = {r["call_id"]: r["state"] for r in db.execute(
            "SELECT call_id, state FROM announcements ORDER BY id")}
        online = [{"staff": c["staff"], "pc": c["pc"]}
                  for c in self.connections if c["role"] == "staff" and c["staff"]]

        def public(row):
            return {
                "id": row["id"], "ticket": row["ticket"], "name": row["name"], "counter": row["counter"],
                "callCount": row["call_count"],
            }

        calls = [{
            **public(row), "staff": row["staff"], "status": row["status"],
            "lastCalled": int(row["last_called"] * 1000), "announce": latest.get(row["id"], "done"),
        } for row in db.execute(
            "SELECT * FROM calls ORDER BY status = 'current' DESC, last_called DESC LIMIT ?", (LIST_MAX,))]
        calls.sort(key=lambda c: -c["lastCalled"])

        # The display follows the voice: a call appears when it is announced
        heard = db.execute(
            "SELECT calls.*, MAX(announcements.id) AS heard FROM announcements JOIN calls ON calls.id = call_id"
            " WHERE state IN ('playing', 'done') GROUP BY call_id ORDER BY heard DESC LIMIT ?",
            (RECENT_MAX + 1,)).fetchall()
        shown = [{**public(row), "heard": row["heard"]} for row in heard]

        upcoming = db.execute(
            "SELECT announcements.id AS announcement, calls.* FROM announcements JOIN calls ON calls.id = call_id"
            " WHERE state = 'waiting' ORDER BY announcements.id LIMIT 1").fetchone()
        totals = db.execute("SELECT COUNT(*) AS called, COALESCE(SUM(call_count - 1), 0) AS recalls"
                            " FROM calls WHERE day = ?", (today(),)).fetchone()
        return {
            "boot": self.boot, "version": self.version,
            "ready": self._ready(), "speaker": self._speaker(), "online": online,
            "settings": {key: self._settings(key) for key in DEFAULT_SETTINGS},
            "calls": calls, "waiting": waiting, "totals": dict(totals),
            "display": {"current": shown[0] if shown else None, "recent": shown[1:]},
            "next": {**public(upcoming), "id": upcoming["announcement"]} if upcoming else None,
        }
