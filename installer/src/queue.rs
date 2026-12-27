//! Shared queue: several staff PCs calling to the same waiting area.
//!
//! One SQLite file holds today's calls, the announcements waiting to be spoken,
//! the settings every PC uses and a log of the last 90 days. All changes go through one lock, so two
//! staff calling the same number at the same moment can't both succeed.
//!
//! Only one page speaks: the patient display with its sound on that connected
//! first. It takes announcements one by one, so voices never overlap.

use std::path::Path;
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use rusqlite::{Connection, OptionalExtension, Row, params};
use serde_json::{Map, Value, json};
use tokio::sync::watch;

const LIST_MAX: i64 = 1000; // calls sent to the pages; every number of the day is still known
const RECENT_MAX: i64 = 3; // earlier calls on the patient display
const SPEAKER_GRACE: Duration = Duration::from_secs(10); // a reloading display may be away this long
const ANNOUNCE_EXPIRES: f64 = 120.0; // seconds; a call that waited longer for a display is not announced
const LOG_DAYS: u64 = 90; // same as LOG_DAYS in script.js
const CARRY_OVER: f64 = 2.0 * 3600.0; // patients still being called at midnight are kept this long

const DISPLAY_KEYS: &[&str] = &["callMode", "showQueueNumber", "useRoom", "rooms", "cooldown", "clinicName"];
const VOICE_KEYS: &[&str] =
    &["voice", "voiceEn", "recordedMoved", "announceLang", "volume", "chimeVolume", "rate"];

const SCHEMA: &str = "
PRAGMA foreign_keys = ON;
PRAGMA secure_delete = ON; -- deleted names don't linger in the file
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
CREATE TABLE IF NOT EXISTS earlier (  -- the call before this one, when someone calls a patient again
    call_id INTEGER PRIMARY KEY REFERENCES calls(id) ON DELETE CASCADE,
    at REAL NOT NULL,
    counter TEXT NOT NULL,
    staff TEXT NOT NULL,
    status TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS log (      -- what happened, to check afterwards; copies, so a reset keeps it
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    at REAL NOT NULL,
    event TEXT NOT NULL,            -- call, recall, announced, missed, arrived, cna, reset
    ticket INTEGER,
    name TEXT NOT NULL DEFAULT '',
    counter TEXT NOT NULL DEFAULT '',
    staff TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS log_day ON log (day);
";

/// A request that can't be done now. The page turns the `error` into a message.
#[derive(Debug)]
pub struct Refused {
    pub status: u16,
    pub body: Value,
}

impl Refused {
    pub fn new(status: u16, code: &str) -> Self {
        Refused { status, body: json!({ "error": code }) }
    }
}

impl From<rusqlite::Error> for Refused {
    fn from(error: rusqlite::Error) -> Self {
        crate::log(&format!("Shared queue: {error}")); // e.g. disk full
        Refused::new(500, "server_error")
    }
}

type Outcome = Result<(), Refused>;

struct Page {
    id: u64,
    role: String,
    pc: String,
    page: String,
    staff: String,
}

struct Inner {
    db: Connection,
    boot: String, // tells the pages the server restarted
    version: u64,
    pages: Vec<Page>,
    next_page: u64,
    speaker_lost: Option<Instant>,
    was_ready: bool,
    cached: (u64, String),
}

pub struct SharedQueue {
    inner: Mutex<Inner>,
    changed: watch::Sender<u64>,
}

fn now() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64()
}

fn today() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}

/// Log entries from before this day are deleted
fn log_start() -> String {
    (chrono::Local::now().date_naive() - chrono::Days::new(LOG_DAYS)).format("%Y-%m-%d").to_string()
}

fn tidy(text: &str, limit: usize) -> String {
    let words: Vec<_> = text.split_whitespace().collect();
    words.join(" ").to_uppercase().chars().take(limit).collect()
}

fn text(value: &Value, limit: usize) -> Result<String, Refused> {
    match value {
        Value::Null => Ok(String::new()),
        Value::String(s) => Ok(tidy(s, limit)),
        _ => Err(Refused::new(400, "bad_request")),
    }
}

fn staff_name(body: &Value) -> Result<String, Refused> {
    let staff = text(&body["staff"], 20)?;
    if staff.is_empty() { Err(Refused::new(400, "bad_request")) } else { Ok(staff) }
}

fn id(body: &Value) -> Result<i64, Refused> {
    body["id"].as_i64().ok_or_else(|| Refused::new(400, "bad_request"))
}

/// The parts of a call that patients may see
fn public(row: &Row, number: i64) -> rusqlite::Result<Value> {
    Ok(json!({
        "id": number,
        "ticket": row.get::<_, i64>("ticket")?,
        "name": row.get::<_, String>("name")?,
        "counter": row.get::<_, String>("counter")?,
        "callCount": row.get::<_, i64>("call_count")?,
    }))
}

impl SharedQueue {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let db = Connection::open(path)?;
        db.execute_batch(SCHEMA)?;
        let inner = Inner {
            db,
            boot: format!("{:x}", (now() * 1000.0) as u64),
            version: 1,
            pages: Vec::new(),
            next_page: 0,
            speaker_lost: None,
            was_ready: false,
            cached: (0, String::new()),
        };
        inner.prune()?;
        Ok(SharedQueue { inner: Mutex::new(inner), changed: watch::channel(1).0 })
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(|broken| broken.into_inner())
    }

    fn notify(&self, inner: &mut Inner) {
        inner.version += 1;
        self.changed.send_replace(inner.version);
    }

    /// Runs one change: all of it is saved, or none of it
    fn change(&self, action: impl FnOnce(&Inner) -> Outcome) -> Outcome {
        let mut inner = self.lock();
        inner.db.execute_batch("BEGIN IMMEDIATE")?;
        let result = inner
            .prune()
            .map_err(Refused::from)
            .and_then(|_| action(&inner))
            .and_then(|()| Ok(inner.db.execute_batch("COMMIT")?));
        if result.is_err() {
            let _ = inner.db.execute_batch("ROLLBACK");
            return result;
        }
        self.notify(&mut inner);
        Ok(())
    }

    /// Things that change with time only; run every few seconds
    pub fn tick(&self) {
        let mut inner = self.lock();
        let ready = inner.ready();
        let pruned = inner.prune().unwrap_or(0);
        if pruned > 0 || ready != inner.was_ready {
            inner.was_ready = ready;
            self.notify(&mut inner);
        }
    }

    pub fn watch(&self) -> watch::Receiver<u64> {
        let mut receiver = self.changed.subscribe();
        receiver.mark_changed(); // a new page gets the state straight away
        receiver
    }

    // ---- Requests from the pages ----

    /// Calls a number. One that was called before is called again: the same patient, perhaps
    /// for another counter. `next`: the next free number, so two PCs never get the same one.
    /// `force`: staff confirmed that someone else is serving this patient.
    pub fn call(&self, body: &Value) -> Outcome {
        let staff = staff_name(body)?;
        let (name, counter) = (text(&body["name"], 60)?, text(&body["counter"], 30)?);
        let (next, force) = (body["next"] == true, body["force"] == true);
        let number = match &body["number"] {
            Value::Null if name.is_empty() && !next => return Err(Refused::new(400, "bad_request")),
            Value::Null => None,
            value => Some(
                value.as_i64().filter(|n| (1..=9999).contains(n)).ok_or_else(|| Refused::new(400, "bad_request"))?,
            ),
        };
        self.change(|q| {
            q.need_speaker()?;
            let ticket = match number.filter(|_| !next) {
                Some(number) => {
                    let used = q.db.query_row("SELECT id FROM calls WHERE ticket = ?", [number], |r| r.get(0));
                    if let Some(call) = used.optional()? {
                        return q.call_again(call, &staff, &name, &counter, force);
                    }
                    number
                }
                None => q.next_number()?,
            };
            if ticket > 9999 {
                return Err(Refused::new(400, "bad_request"));
            }
            q.finish_current(&staff)?;
            q.db.execute(
                "INSERT INTO calls (day, ticket, name, counter, staff, status, call_count, last_called)
                 VALUES (?, ?, ?, ?, ?, 'current', 1, ?)",
                params![today(), ticket, name, counter, staff, now()],
            )?;
            let call = q.db.last_insert_rowid();
            q.record("call", call)?;
            q.announce(call)
        })
    }

    pub fn recall(&self, body: &Value) -> Outcome {
        let (staff, call) = (staff_name(body)?, id(body)?);
        // Sent by a PC with its own counter: the patient must go there, not to the counter that called first
        let counter = text(&body["counter"], 30)?;
        self.change(|q| {
            q.need_speaker()?;
            q.call_again(call, &staff, "", &counter, false)
        })
    }

    pub fn outcome(&self, body: &Value) -> Outcome {
        let (staff, call) = (staff_name(body)?, id(body)?);
        let outcome = body["outcome"].as_str().filter(|o| ["arrived", "cna"].contains(o));
        let outcome = outcome.ok_or_else(|| Refused::new(400, "bad_request"))?;
        self.change(|q| {
            let done = q.db.execute(
                "UPDATE calls SET status = ? WHERE id = ? AND staff = ? AND status = 'current'",
                params![outcome, call, staff],
            )?;
            if done == 0 {
                return Err(Refused::new(409, "not_yours"));
            }
            q.record(outcome, call)?;
            q.db.execute("DELETE FROM announcements WHERE call_id = ? AND state = 'waiting'", [call])?;
            Ok(())
        })
    }

    /// The speaking display starts or finishes an announcement
    pub fn announced(&self, body: &Value) -> Outcome {
        let (page, number) = (body["page"].as_str().unwrap_or(""), id(body)?);
        self.change(|q| match body["event"].as_str() {
            Some("start") => {
                if page.is_empty() || q.speaker() != Some(page) {
                    return Err(Refused::new(409, "not_speaker"));
                }
                let started = q.db.execute(
                    "UPDATE announcements SET state = 'playing', page = ? WHERE id = ? AND state = 'waiting'",
                    params![page, number],
                )?;
                if started == 0 { Err(Refused::new(409, "gone")) } else { Ok(()) }
            }
            Some("done") => {
                let done = q.db.execute(
                    "UPDATE announcements SET state = 'done' WHERE id = ? AND state = 'playing' AND page = ?",
                    params![number, page],
                )?;
                if done > 0 {
                    let call =
                        q.db.query_row("SELECT call_id FROM announcements WHERE id = ?", [number], |r| r.get(0))?;
                    q.record("announced", call)?;
                }
                Ok(())
            }
            _ => Err(Refused::new(400, "bad_request")),
        })
    }

    pub fn save_settings(&self, body: &Value) -> Outcome {
        self.change(|q| {
            for (key, allowed) in [("display", DISPLAY_KEYS), ("voice", VOICE_KEYS)] {
                let patch = match &body[key] {
                    Value::Null => continue,
                    Value::Object(patch) => patch,
                    _ => return Err(Refused::new(400, "bad_request")),
                };
                let mut saved = q.settings(key)?;
                for (name, value) in patch.iter().filter(|(name, _)| allowed.contains(&name.as_str())) {
                    saved.insert(name.clone(), value.clone());
                }
                q.db.execute(
                    "INSERT INTO settings (key, value) VALUES (?, ?)
                     ON CONFLICT (key) DO UPDATE SET value = excluded.value",
                    params![key, Value::Object(saved).to_string()],
                )?;
            }
            Ok(())
        })
    }

    pub fn reset(&self) -> Outcome {
        self.change(|q| {
            q.db.execute("DELETE FROM calls", [])?;
            q.db.execute("INSERT INTO log (day, at, event) VALUES (?, ?, 'reset')", params![today(), now()])?;
            Ok(())
        })
    }

    pub fn clear_log(&self) -> Outcome {
        self.change(|q| {
            q.db.execute("DELETE FROM log", [])?;
            Ok(())
        })
    }

    /// The days that have a log, newest first, and what happened on `day` (or on the newest)
    pub fn log(&self, day: &str) -> Result<String, Refused> {
        let inner = self.lock();
        inner.prune()?;
        let mut days = inner.db.prepare("SELECT DISTINCT day FROM log ORDER BY day DESC")?;
        let days = days.query_map([], |r| r.get(0))?.collect::<rusqlite::Result<Vec<String>>>()?;
        let day = days.iter().find(|d| *d == day).or(days.first()).cloned().unwrap_or_default();
        let mut entries = inner.db.prepare("SELECT * FROM log WHERE day = ? ORDER BY id DESC")?;
        let entries = entries
            .query_map([&day], |r| {
                Ok(json!({
                    "at": (r.get::<_, f64>("at")? * 1000.0) as i64,
                    "event": r.get::<_, String>("event")?,
                    "ticket": r.get::<_, Option<i64>>("ticket")?,
                    "name": r.get::<_, String>("name")?,
                    "counter": r.get::<_, String>("counter")?,
                    "staff": r.get::<_, String>("staff")?,
                }))
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(json!({ "days": days, "day": day, "entries": entries }).to_string())
    }

    // ---- Connected pages ----

    pub fn connect(&self, role: &str, pc: &str, page: &str, staff: &str) -> u64 {
        let mut inner = self.lock();
        if role == "speaker" {
            // A reloaded display takes over from its old self straight away
            for other in inner.pages.iter_mut().filter(|o| o.role == "speaker" && o.pc == pc && o.page != page) {
                other.role = "display".into();
            }
        }
        inner.next_page += 1;
        let id = inner.next_page;
        let (role, pc, page) = (role.to_string(), pc.to_string(), page.to_string());
        inner.pages.push(Page { id, role, pc, page, staff: tidy(staff, 20) });
        self.settle(&mut inner);
        id
    }

    pub fn disconnect(&self, id: u64) {
        let mut inner = self.lock();
        let had_speaker = inner.speaker().is_some();
        inner.pages.retain(|p| p.id != id);
        if had_speaker && inner.speaker().is_none() {
            inner.speaker_lost = Some(Instant::now());
        }
        self.settle(&mut inner);
    }

    /// After pages come and go: give an unfinished announcement to the new speaker
    fn settle(&self, inner: &mut Inner) {
        if let Some(speaker) = inner.speaker() {
            let requeued = inner.db.execute(
                "UPDATE announcements SET state = 'waiting', page = '' WHERE state = 'playing' AND page <> ?",
                [speaker],
            );
            // Not a flood of old calls when the display was closed for a while
            let expired = if inner.was_ready { Ok(()) } else { inner.expire() };
            if let Err(error) = requeued.map(|_| ()).and(expired) {
                crate::log(&format!("Shared queue: {error}"));
            }
        }
        inner.was_ready = inner.ready();
        self.notify(inner);
    }

    /// What the pages show, as JSON
    pub fn state(&self) -> Result<String, Refused> {
        let mut inner = self.lock();
        if inner.cached.0 != inner.version {
            let state = inner.state()?.to_string();
            inner.cached = (inner.version, state);
        }
        Ok(inner.cached.1.clone())
    }
}

impl Inner {
    /// Each day starts empty, apart from patients being called over midnight.
    /// Returns how many calls went.
    fn prune(&self) -> rusqlite::Result<usize> {
        self.db.execute("DELETE FROM log WHERE day < ?", [log_start()])?;
        self.db.execute(
            "DELETE FROM calls WHERE day <> ? AND NOT (status = 'current' AND last_called > ?)",
            params![today(), now() - CARRY_OVER],
        )
    }

    fn speaker(&self) -> Option<&str> {
        self.pages.iter().find(|p| p.role == "speaker").map(|p| p.page.as_str())
    }

    fn ready(&self) -> bool {
        self.speaker().is_some() || self.speaker_lost.is_some_and(|lost| lost.elapsed() < SPEAKER_GRACE)
    }

    fn need_speaker(&self) -> Outcome {
        if self.ready() { Ok(()) } else { Err(Refused::new(409, "no_speaker")) }
    }

    fn online(&self, staff: &str) -> bool {
        self.pages.iter().any(|p| p.role == "staff" && p.staff == staff)
    }

    /// The number after the last new one, without those already used
    fn next_number(&self) -> rusqlite::Result<i64> {
        let last: Option<i64> = self
            .db
            .query_row("SELECT ticket FROM calls WHERE day = ? ORDER BY id DESC LIMIT 1", [today()], |r| r.get(0))
            .optional()?;
        let mut next = last.unwrap_or(0) + 1;
        let mut used = self.db.prepare("SELECT ticket FROM calls WHERE ticket >= ? ORDER BY ticket")?;
        for ticket in used.query_map([next], |r| r.get::<_, i64>(0))? {
            if ticket? != next {
                break;
            }
            next += 1;
        }
        Ok(next)
    }

    /// An empty name or counter stays as it was
    fn call_again(&self, call: i64, staff: &str, name: &str, counter: &str, force: bool) -> Outcome {
        let (owner, status, at, ticket): (String, String, String, i64) = self
            .db
            .query_row("SELECT staff, status, counter, ticket FROM calls WHERE id = ?", [call], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
            })
            .optional()?
            .ok_or_else(|| Refused::new(404, "gone"))?;
        let mine = status == "current" && owner == staff;
        // Someone who closed the page without finishing doesn't block the patient
        if status == "current" && !mine && !force && self.online(&owner) {
            let body = json!({ "error": "served_by", "staff": owner, "counter": at, "number": ticket });
            return Err(Refused { status: 409, body });
        }
        let pending: i64 = self.db.query_row(
            "SELECT COUNT(*) FROM announcements WHERE call_id = ? AND state IN ('waiting', 'playing')",
            [call],
            |r| r.get(0),
        )?;
        if pending > 0 {
            return Err(Refused::new(409, "still_announcing"));
        }
        if !mine {
            self.db.execute(
                "INSERT OR REPLACE INTO earlier (call_id, at, counter, staff, status)
                 SELECT id, last_called, counter, staff, status FROM calls WHERE id = ?",
                [call],
            )?;
            self.finish_current(staff)?;
        }
        self.db.execute(
            "UPDATE calls SET staff = ?1, status = 'current', call_count = call_count + 1, last_called = ?2,
             counter = CASE WHEN ?3 = '' THEN counter ELSE ?3 END,
             name = CASE WHEN ?4 = '' THEN name ELSE ?4 END WHERE id = ?5",
            params![staff, now(), counter, name, call],
        )?;
        self.record("recall", call)?;
        self.announce(call)
    }

    fn finish_current(&self, staff: &str) -> Outcome {
        self.db.execute("UPDATE calls SET status = 'done' WHERE staff = ? AND status = 'current'", [staff])?;
        Ok(())
    }

    fn record(&self, event: &str, call: i64) -> rusqlite::Result<()> {
        self.db.execute(
            "INSERT INTO log (day, at, event, ticket, name, counter, staff)
             SELECT ?, ?, ?, ticket, name, counter, staff FROM calls WHERE id = ?",
            params![today(), now(), event, call],
        )?;
        Ok(())
    }

    /// Calls that waited too long for a display are not announced any more
    fn expire(&self) -> rusqlite::Result<()> {
        let mut missed = self.db.prepare(
            "UPDATE announcements SET state = 'missed' WHERE state = 'waiting' AND created < ? RETURNING call_id",
        )?;
        let missed = missed
            .query_map([now() - ANNOUNCE_EXPIRES], |r| r.get(0))?
            .collect::<rusqlite::Result<Vec<i64>>>()?;
        missed.into_iter().try_for_each(|call| self.record("missed", call))
    }

    fn announce(&self, call: i64) -> Outcome {
        self.db.execute(
            "INSERT INTO announcements (call_id, state, created) VALUES (?, 'waiting', ?)",
            params![call, now()],
        )?;
        Ok(())
    }

    fn settings(&self, key: &str) -> rusqlite::Result<Map<String, Value>> {
        let saved: Option<String> =
            self.db.query_row("SELECT value FROM settings WHERE key = ?", [key], |r| r.get(0)).optional()?;
        if let Some(Value::Object(saved)) = saved.and_then(|s| serde_json::from_str(&s).ok()) {
            return Ok(saved);
        }
        let default = match key {
            "display" => json!({ "callMode": "number", "useRoom": false }),
            _ => json!({ "recordedMoved": true }),
        };
        Ok(default.as_object().cloned().unwrap_or_default())
    }

    fn state(&self) -> rusqlite::Result<Value> {
        let db = &self.db;
        let mut waiting = db.prepare("SELECT call_id FROM announcements WHERE state = 'waiting' ORDER BY id")?;
        let waiting = waiting.query_map([], |r| r.get(0))?.collect::<rusqlite::Result<Vec<i64>>>()?;

        let mut calls = db.prepare(
            "SELECT * FROM (
                SELECT calls.*, earlier.at AS before_at, earlier.counter AS before_counter,
                       earlier.staff AS before_staff, earlier.status AS before_status, COALESCE((SELECT state FROM announcements WHERE call_id = calls.id
                                          ORDER BY announcements.id DESC LIMIT 1), 'done') AS announce
                FROM calls LEFT JOIN earlier ON earlier.call_id = calls.id
                ORDER BY calls.status = 'current' DESC, last_called DESC LIMIT ?
             ) ORDER BY last_called DESC",
        )?;
        let calls = calls
            .query_map([LIST_MAX], |r| {
                let mut call = public(r, r.get("id")?)?;
                call["staff"] = json!(r.get::<_, String>("staff")?);
                call["status"] = json!(r.get::<_, String>("status")?);
                call["lastCalled"] = json!((r.get::<_, f64>("last_called")? * 1000.0) as i64);
                call["announce"] = json!(r.get::<_, String>("announce")?);
                if let Some(at) = r.get::<_, Option<f64>>("before_at")? {
                    call["before"] = json!({
                        "at": (at * 1000.0) as i64,
                        "counter": r.get::<_, String>("before_counter")?,
                        "staff": r.get::<_, String>("before_staff")?,
                        "status": r.get::<_, String>("before_status")?,
                    });
                }
                Ok(call)
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;

        // The display follows the voice: a call appears when it is announced
        let mut heard = db.prepare(
            "SELECT calls.*, MAX(announcements.id) AS heard FROM announcements JOIN calls ON calls.id = call_id
             WHERE state IN ('playing', 'done') GROUP BY call_id ORDER BY heard DESC LIMIT ?",
        )?;
        let mut heard = heard
            .query_map([RECENT_MAX + 1], |r| public(r, r.get("id")?))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        let current = if heard.is_empty() { Value::Null } else { heard.remove(0) };

        let next = db
            .query_row(
                "SELECT announcements.id AS announcement, calls.* FROM announcements JOIN calls ON calls.id = call_id
                 WHERE state = 'waiting' ORDER BY announcements.id LIMIT 1",
                [],
                |r| public(r, r.get("announcement")?),
            )
            .optional()?;
        let (called, recalls): (i64, i64) = db.query_row(
            "SELECT COUNT(*), COALESCE(SUM(call_count - 1), 0) FROM calls WHERE day = ?",
            [today()],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?;
        let online: Vec<_> = self
            .pages
            .iter()
            .filter(|p| p.role == "staff" && !p.staff.is_empty())
            .map(|p| json!({ "staff": p.staff, "pc": p.pc }))
            .collect();

        Ok(json!({
            "app": crate::BUILD, "boot": self.boot, "version": self.version,
            "ready": self.ready(), "speaker": self.speaker(), "online": online,
            "settings": { "display": self.settings("display")?, "voice": self.settings("voice")? },
            "calls": calls, "waiting": waiting,
            "totals": { "called": called, "recalls": recalls },
            "display": { "current": current, "recent": heard },
            "next": next,
            "nextNumber": self.next_number()?,
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A queue in memory, with a display that speaks and one staff page per name
    fn queue(staff: &[&str]) -> SharedQueue {
        let q = SharedQueue::open(Path::new(":memory:")).unwrap();
        q.connect("speaker", "host", "tv", "");
        for name in staff {
            q.connect("staff", name, name, name);
        }
        q
    }

    fn state(q: &SharedQueue) -> Value {
        serde_json::from_str(&q.state().unwrap()).unwrap()
    }

    fn call(q: &SharedQueue, staff: &str, number: i64) -> Outcome {
        q.call(&json!({ "staff": staff, "number": number, "counter": "Bilik 1" }))
    }

    fn call_id(q: &SharedQueue, number: i64) -> i64 {
        let state = state(q);
        let calls = state["calls"].as_array().unwrap();
        calls.iter().find(|c| c["ticket"] == number).unwrap()["id"].as_i64().unwrap()
    }

    fn status(q: &SharedQueue, number: i64) -> String {
        let state = state(q);
        let calls = state["calls"].as_array().unwrap();
        calls.iter().find(|c| c["ticket"] == number).unwrap()["status"].as_str().unwrap().to_string()
    }

    /// Speaks the next announcement and returns its queue number
    fn speak(q: &SharedQueue, page: &str) -> i64 {
        let next = state(q)["next"].clone();
        for event in ["start", "done"] {
            q.announced(&json!({ "page": page, "id": next["id"], "event": event })).unwrap();
        }
        next["ticket"].as_i64().unwrap()
    }

    fn log(q: &SharedQueue, day: &str) -> Value {
        serde_json::from_str(&q.log(day).unwrap()).unwrap()
    }

    /// Events of the newest day, oldest first
    fn events(q: &SharedQueue) -> Vec<String> {
        let log = log(q, "");
        log["entries"].as_array().unwrap().iter().rev().map(|e| e["event"].as_str().unwrap().into()).collect()
    }

    fn error(outcome: Outcome) -> String {
        outcome.unwrap_err().body["error"].as_str().unwrap().to_string()
    }

    fn sql(q: &SharedQueue, sql: &str) {
        q.lock().db.execute_batch(sql).unwrap();
    }

    #[test]
    fn a_number_called_before_is_called_again() {
        let q = queue(&["ANA", "BEN"]);
        call(&q, "Ana", 7).unwrap();
        speak(&q, "tv");
        q.outcome(&json!({ "staff": "Ana", "id": call_id(&q, 7), "outcome": "cna" })).unwrap();
        q.call(&json!({ "staff": "Ben", "number": 7, "counter": "Bilik 2" })).unwrap();
        let state = state(&q);
        assert_eq!(state["calls"].as_array().unwrap().len(), 1);
        let call = &state["calls"][0];
        assert_eq!((&call["staff"], &call["counter"], &call["status"]), (&json!("BEN"), &json!("BILIK 2"), &json!("current")));
        let before = &call["before"];
        assert_eq!((&before["staff"], &before["counter"], &before["status"]), (&json!("ANA"), &json!("BILIK 1"), &json!("cna")));
        assert_eq!(state["totals"], json!({ "called": 1, "recalls": 1 }));
        assert_eq!(events(&q), ["call", "announced", "cna", "recall"]);
    }

    #[test]
    fn taking_over_a_patient_needs_a_second_enter() {
        let q = queue(&["ANA", "BEN"]);
        call(&q, "Ana", 7).unwrap();
        speak(&q, "tv");
        let refused = call(&q, "Ben", 7).unwrap_err();
        assert_eq!(refused.body, json!({ "error": "served_by", "staff": "ANA", "counter": "BILIK 1", "number": 7 }));
        assert_eq!(state(&q)["calls"][0]["staff"], "ANA");
        q.call(&json!({ "staff": "Ben", "number": 7, "counter": "Bilik 2", "force": true })).unwrap();
        assert_eq!(state(&q)["calls"][0]["staff"], "BEN");
        call(&q, "Ana", 8).unwrap(); // no longer Ana's, so Ben's patient stays current
        assert_eq!(status(&q, 7), "current");
    }

    #[test]
    fn calling_again_keeps_the_name_unless_another_is_typed() {
        let q = queue(&["ANA"]);
        for (name, shown) in [("Ali", "ALI"), ("", "ALI"), ("Abu", "ABU")] {
            q.call(&json!({ "staff": "Ana", "number": 7, "name": name })).unwrap();
            speak(&q, "tv");
            assert_eq!(state(&q)["calls"][0]["name"], shown);
        }
        assert_eq!(state(&q)["calls"][0]["before"], Value::Null, "your own patient, all the time");
    }

    #[test]
    fn next_number_follows_the_last_new_one() {
        let q = queue(&["ANA", "BEN"]);
        let next = |staff: &str| {
            q.call(&json!({ "staff": staff, "number": 1, "next": true })).unwrap();
            speak(&q, "tv")
        };
        assert_eq!(state(&q)["nextNumber"], 1);
        assert_eq!((next("Ana"), next("Ben")), (1, 2), "both PCs showed 1");
        call(&q, "Ana", 5).unwrap();
        speak(&q, "tv");
        call(&q, "Ana", 3).unwrap();
        speak(&q, "tv");
        assert_eq!((next("Ana"), next("Ana")), (4, 6));
        call(&q, "Ben", 1).unwrap(); // calling an old number again changes nothing
        assert_eq!(state(&q)["nextNumber"], 7);
        call(&q, "Ana", 9999).unwrap();
        assert_eq!(error(q.call(&json!({ "staff": "Ana", "next": true }))), "bad_request");
    }

    #[test]
    fn wrong_requests_change_nothing() {
        let q = queue(&["ANA"]);
        for body in [
            json!({ "staff": "Ana", "number": 0 }),
            json!({ "staff": "Ana", "number": 10000 }),
            json!({ "staff": "Ana", "number": "7" }),
            json!({ "staff": "Ana" }),
            json!({ "staff": " ", "number": 7 }),
        ] {
            assert_eq!(error(q.call(&body)), "bad_request", "{body}");
        }
        assert_eq!(events(&q).len(), 0);
    }

    #[test]
    fn calls_need_a_display_with_sound() {
        let q = SharedQueue::open(Path::new(":memory:")).unwrap();
        assert_eq!(error(call(&q, "Ana", 1)), "no_speaker");
        q.connect("display", "host", "tv", "");
        assert_eq!(error(call(&q, "Ana", 1)), "no_speaker");
        q.connect("speaker", "host", "tv", "");
        call(&q, "Ana", 1).unwrap();
    }

    #[test]
    fn announcements_keep_their_order_and_one_display_speaks() {
        let q = queue(&["ANA", "BEN"]);
        q.connect("speaker", "other", "tv2", "");
        call(&q, "Ana", 2).unwrap();
        call(&q, "Ben", 1).unwrap();
        let next = state(&q)["next"]["id"].clone();
        let other = json!({ "page": "tv2", "id": next, "event": "start" });
        assert_eq!(error(q.announced(&other)), "not_speaker");
        assert_eq!((speak(&q, "tv"), speak(&q, "tv")), (2, 1));
        assert_eq!(state(&q)["next"], Value::Null);
        assert_eq!(state(&q)["display"]["current"]["ticket"], 1);
    }

    #[test]
    fn an_interrupted_announcement_goes_to_the_new_display() {
        let q = SharedQueue::open(Path::new(":memory:")).unwrap();
        let old = q.connect("speaker", "host", "tv", "");
        call(&q, "Ana", 5).unwrap();
        let next = state(&q)["next"]["id"].clone();
        q.announced(&json!({ "page": "tv", "id": next, "event": "start" })).unwrap();
        q.disconnect(old);
        assert_eq!(state(&q)["ready"], true, "a reloading display may be away for a moment");
        q.connect("speaker", "host", "new", "");
        assert_eq!(speak(&q, "new"), 5);
    }

    #[test]
    fn calls_that_waited_too_long_are_missed() {
        let q = SharedQueue::open(Path::new(":memory:")).unwrap();
        let old = q.connect("speaker", "host", "tv", "");
        call(&q, "Ana", 5).unwrap();
        q.disconnect(old);
        sql(&q, "UPDATE announcements SET created = created - 1000");
        q.lock().speaker_lost = None; // away for longer than the grace time
        q.tick();
        q.connect("speaker", "host", "new", "");
        assert_eq!(state(&q)["next"], Value::Null);
        assert_eq!(state(&q)["calls"][0]["announce"], "missed");
        assert_eq!(events(&q), ["call", "missed"]);
    }

    #[test]
    fn a_new_call_finishes_only_your_own_patient() {
        let q = queue(&["ANA", "BEN"]);
        call(&q, "Ana", 1).unwrap();
        call(&q, "Ben", 2).unwrap();
        call(&q, "Ana", 3).unwrap();
        assert_eq!((status(&q, 1), status(&q, 2), status(&q, 3)), ("done".into(), "current".into(), "current".into()));
        let body = json!({ "staff": "Ana", "id": call_id(&q, 2), "outcome": "arrived" });
        assert_eq!(error(q.outcome(&body)), "not_yours");
    }

    #[test]
    fn recall_respects_who_is_serving() {
        let q = SharedQueue::open(Path::new(":memory:")).unwrap();
        q.connect("speaker", "host", "tv", "");
        let ana = q.connect("staff", "a", "a", "Ana");
        call(&q, "Ana", 1).unwrap();
        let recall = json!({ "staff": "Ben", "id": call_id(&q, 1), "counter": "Bilik 2" });
        assert_eq!(error(q.recall(&recall)), "served_by");
        q.disconnect(ana);
        assert_eq!(error(q.recall(&recall)), "still_announcing");
        speak(&q, "tv");
        q.recall(&recall).unwrap();
        let call = &state(&q)["calls"][0];
        assert_eq!((&call["staff"], &call["counter"], &call["callCount"]), (&json!("BEN"), &json!("BILIK 2"), &json!(2)));
    }

    #[test]
    fn an_outcome_cancels_the_waiting_announcement() {
        let q = queue(&["ANA"]);
        call(&q, "Ana", 1).unwrap();
        q.outcome(&json!({ "staff": "Ana", "id": call_id(&q, 1), "outcome": "arrived" })).unwrap();
        assert_eq!(state(&q)["next"], Value::Null);
        assert_eq!(status(&q, 1), "arrived");
    }

    #[test]
    fn a_new_day_starts_empty_but_keeps_the_log() {
        let q = queue(&["ANA", "BEN"]);
        call(&q, "Ana", 1).unwrap();
        call(&q, "Ana", 2).unwrap();
        call(&q, "Ben", 3).unwrap();
        // 1 is finished, 2 was called just before midnight, 3 was left open long ago
        sql(&q, "UPDATE calls SET day = '2000-01-01'; UPDATE calls SET last_called = 0 WHERE ticket = 3");
        q.tick();
        let state = state(&q);
        let left: Vec<_> = state["calls"].as_array().unwrap().iter().map(|c| c["ticket"].as_i64().unwrap()).collect();
        assert_eq!(left, [2]);
        call(&q, "Ben", 1).unwrap();
        assert_eq!(events(&q).len(), 4);
    }

    #[test]
    fn the_log_says_what_happened() {
        let q = queue(&["ANA"]);
        call(&q, "Ana", 1).unwrap();
        speak(&q, "tv");
        let id = call_id(&q, 1);
        q.recall(&json!({ "staff": "Ana", "id": id, "counter": "Bilik 2" })).unwrap();
        speak(&q, "tv");
        q.outcome(&json!({ "staff": "Ana", "id": id, "outcome": "cna" })).unwrap();
        assert!(call(&q, "Ana", 0).is_err()); // refused: not in the log
        q.reset().unwrap();
        assert_eq!(events(&q), ["call", "announced", "recall", "announced", "cna", "reset"]);
        let log = log(&q, &today());
        let first = log["entries"].as_array().unwrap().last().unwrap();
        assert_eq!((&first["ticket"], &first["staff"], &first["counter"]), (&json!(1), &json!("ANA"), &json!("BILIK 1")));
        q.clear_log().unwrap();
        assert_eq!(events(&q).len(), 0);
    }

    #[test]
    fn the_log_is_kept_for_90_days() {
        let q = queue(&["ANA"]);
        for number in 1..=3 {
            call(&q, "Ana", number).unwrap();
        }
        let ago = |days| (chrono::Local::now().date_naive() - chrono::Days::new(days)).to_string();
        sql(&q, &format!("UPDATE log SET day = '{}' WHERE ticket = 1", ago(91)));
        sql(&q, &format!("UPDATE log SET day = '{}' WHERE ticket = 2", ago(90)));
        q.tick();
        assert_eq!(log(&q, "")["days"], json!([today(), ago(90)]));
        assert_eq!(log(&q, &ago(90))["entries"][0]["ticket"], 2);
    }

    #[test]
    fn settings_ignore_unknown_keys() {
        let q = queue(&[]);
        q.save_settings(&json!({ "display": { "callMode": "mix", "other": 1 }, "voice": { "volume": 0.5 } })).unwrap();
        let settings = state(&q)["settings"].clone();
        assert_eq!(settings["display"], json!({ "callMode": "mix", "useRoom": false }));
        assert_eq!(settings["voice"]["volume"], 0.5);
    }
}
