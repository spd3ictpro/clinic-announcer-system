//! The web server on the host PC: the app's pages and the shared queue.
//!
//!   GET  /api/state, /api/events (live updates), /api/info, /api/log
//!   POST /api/call, /api/recall, /api/outcome, /api/announce, /api/settings, /api/reset,
//!        /api/clear-log
//!
//! Settings, reset, the log and sound belong to the host PC, the one this runs on.
//! There are no passwords: use it on the staff network only.

use std::collections::HashMap;
use std::convert::Infallible;
use std::net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream, ToSocketAddrs, UdpSocket};
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;

use axum::Router;
use axum::body::Bytes;
use axum::extract::{ConnectInfo, DefaultBodyLimit, Path as UrlPath, Query, Request, State};
use axum::http::{HeaderMap, StatusCode, Uri, header};
use axum::middleware::{self, Next};
use axum::response::sse::{Event, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use futures_util::stream::{self, Stream};
use serde_json::{Value, json};

use crate::queue::{Refused, SharedQueue};

const HEARTBEAT: Duration = Duration::from_secs(5);
const MAX_BODY: usize = 64 * 1024;

type Shared = Arc<SharedQueue>;
type Client = ConnectInfo<SocketAddr>;

/// Is the page open on this PC itself? Only an address of this PC can be bound here.
fn on_host(client: &Client) -> bool {
    let ip = client.0.ip();
    // Lets a test on one PC act as another one; not part of the released program
    if cfg!(debug_assertions) && std::env::var_os("CLINIC_TEST_REMOTE").is_some() {
        return ip.is_loopback();
    }
    ip.is_loopback() || TcpListener::bind((ip, 0)).is_ok()
}

pub fn port_in_use(port: u16) -> bool {
    let local = SocketAddr::from((Ipv4Addr::LOCALHOST, port));
    TcpStream::connect_timeout(&local, Duration::from_millis(500)).is_ok()
        || TcpListener::bind((Ipv4Addr::UNSPECIFIED, port)).is_err()
}

fn pc_name() -> String {
    std::env::var("COMPUTERNAME").unwrap_or_default().to_lowercase()
}

/// This PC's addresses on the clinic network, the one in use first
pub fn lan_addresses(port: u16) -> Vec<String> {
    let mut found: Vec<IpAddr> = Vec::new();
    // Sends nothing; only picks the network card
    if let Ok(socket) = UdpSocket::bind("0.0.0.0:0")
        && socket.connect("192.0.2.1:9").is_ok()
        && let Ok(address) = socket.local_addr()
    {
        found.push(address.ip());
    }
    if let Ok(more) = (pc_name().as_str(), 0).to_socket_addrs() {
        found.extend(more.map(|a| a.ip()));
    }
    let mut addresses = Vec::new();
    for ip in found {
        if let IpAddr::V4(ip) = ip
            && !(ip.is_loopback() || ip.is_link_local() || ip.is_unspecified())
        {
            let address = format!("http://{ip}:{port}/");
            if !addresses.contains(&address) {
                addresses.push(address);
            }
        }
    }
    addresses
}

/// `ready` runs once pages can be opened
pub fn run(port: u16, data: &Path, ready: impl FnOnce()) -> Result<(), String> {
    if port_in_use(port) {
        return Err(format!("Port {port} is already in use. Is the server already running?"));
    }
    std::fs::create_dir_all(data).map_err(|e| e.to_string())?;
    let queue = Arc::new(SharedQueue::open(&data.join("queue.db")).map_err(|e| e.to_string())?);
    let runtime = tokio::runtime::Runtime::new().map_err(|e| e.to_string())?;
    runtime.block_on(async {
        let ticking = queue.clone();
        tokio::spawn(async move {
            loop {
                tokio::time::sleep(Duration::from_secs(2)).await;
                ticking.tick();
            }
        });
        let listener = tokio::net::TcpListener::bind((Ipv4Addr::UNSPECIFIED, port)).await;
        let listener = listener.map_err(|e| e.to_string())?;
        crate::log(&format!("Shared queue started on port {port}"));
        ready();
        let app = app(queue, port).into_make_service_with_connect_info::<SocketAddr>();
        axum::serve(listener, app).await.map_err(|e| e.to_string())
    })
}

fn app(queue: Shared, port: u16) -> Router {
    let api = Router::new()
        .route("/state", get(async |State(queue): State<Shared>| answer(queue.state())))
        .route("/info", get(async move || json_response(200, json!({ "addresses": lan_addresses(port) }).to_string())))
        .route("/events", get(events))
        .route("/log", get(log))
        .route("/{action}", post(change))
        .layer(DefaultBodyLimit::max(MAX_BODY))
        .layer(middleware::from_fn(own_address_only))
        .with_state(queue);
    Router::new()
        .nest("/api", api)
        .route("/config.js", get(async |client: Client| {
            let headers = [(header::CONTENT_TYPE, "text/javascript"), (header::CACHE_CONTROL, "no-cache")];
            (headers, crate::page_config(true, on_host(&client)))
        }))
        .fallback(get(page))
}

/// Only pages opened from this server, by address or by this PC's name
async fn own_address_only(request: Request, next: Next) -> Response {
    let host = request.headers().get(header::HOST).and_then(|h| h.to_str().ok()).unwrap_or("");
    let host = match host.rsplit_once(':') {
        Some((name, port)) if port.chars().all(|c| c.is_ascii_digit()) => name,
        _ => host,
    };
    let host = host.trim_matches(['[', ']']).to_lowercase();
    let pc = pc_name();
    if host.parse::<IpAddr>().is_ok() || host == "localhost" || host == pc || host == format!("{pc}.local") {
        next.run(request).await
    } else {
        json_response(403, json!({ "error": "bad_host" }).to_string())
    }
}

fn json_response(status: u16, body: String) -> Response {
    let status = StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    (status, [(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "no-store")], body).into_response()
}

fn answer(state: Result<String, Refused>) -> Response {
    match state {
        Ok(state) => json_response(200, state),
        Err(refused) => json_response(refused.status, refused.body.to_string()),
    }
}

/// What happened in the last 90 days: ?day=2026-12-31, or the newest day
async fn log(
    State(queue): State<Shared>,
    client: Client,
    Query(query): Query<HashMap<String, String>>,
) -> Response {
    if !on_host(&client) {
        return answer(Err(Refused::new(403, "host_only")));
    }
    let day = query.get("day").cloned().unwrap_or_default();
    let log = tokio::task::spawn_blocking(move || queue.log(&day));
    answer(log.await.unwrap_or_else(|_| Err(Refused::new(500, "server_error"))))
}

async fn change(
    State(queue): State<Shared>,
    client: Client,
    UrlPath(action): UrlPath<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if ["settings", "reset", "clear-log", "announce"].contains(&action.as_str()) && !on_host(&client) {
        return answer(Err(Refused::new(403, "host_only")));
    }
    // Other websites can't send this type here without permission
    let kind = headers.get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("");
    if kind.split(';').next().unwrap_or("").trim() != "application/json" {
        return answer(Err(Refused::new(415, "bad_request")));
    }
    let body = match serde_json::from_slice::<Value>(&body) {
        Ok(body) if body.is_object() => body,
        _ => return answer(Err(Refused::new(400, "bad_request"))),
    };
    let done = tokio::task::spawn_blocking(move || {
        match action.as_str() {
            "call" => queue.call(&body),
            "recall" => queue.recall(&body),
            "outcome" => queue.outcome(&body),
            "announce" => queue.announced(&body),
            "settings" => queue.save_settings(&body),
            "reset" => queue.reset(),
            "clear-log" => queue.clear_log(),
            _ => Err(Refused::new(404, "not_found")),
        }?;
        queue.state()
    });
    answer(done.await.unwrap_or_else(|_| Err(Refused::new(500, "server_error"))))
}

/// Tells the queue when the page is closed
struct Connected {
    queue: Shared,
    id: u64,
}

impl Drop for Connected {
    fn drop(&mut self) {
        self.queue.disconnect(self.id);
    }
}

async fn events(
    State(queue): State<Shared>,
    client: Client,
    Query(query): Query<HashMap<String, String>>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let value = |key: &str| query.get(key).map(|v| v.chars().take(60).collect::<String>()).unwrap_or_default();
    let role = match value("role").as_str() {
        "staff" => "staff".to_string(),
        "speaker" if on_host(&client) => "speaker".to_string(),
        _ => "display".to_string(),
    };
    let id = queue.connect(&role, &value("pc"), &value("page"), &value("staff"));
    let connected = Connected { queue: queue.clone(), id };
    let retry = stream::once(async { Ok(Event::default().retry(Duration::from_secs(2))) });
    let updates = stream::unfold((connected, queue.watch()), async |(connected, mut changed)| {
        let event = match tokio::time::timeout(HEARTBEAT, changed.changed()).await {
            Ok(Ok(())) => {
                changed.mark_unchanged();
                Event::default().data(connected.queue.state().ok()?)
            }
            Ok(Err(_)) => return None,
            Err(_) => Event::default().event("ping").data("1"),
        };
        Some((Ok(event), (connected, changed)))
    });
    Sse::new(stream::StreamExt::chain(retry, updates))
}

fn file(kind: &'static str, body: &'static [u8]) -> Response {
    // Always check for a newer file, so an updated app shows straight away
    ([(header::CONTENT_TYPE, kind), (header::CACHE_CONTROL, "no-cache")], body).into_response()
}

/// The app's files are inside this program, so nothing else on the PC can be read
async fn page(uri: Uri) -> Response {
    let name = match uri.path().trim_start_matches('/') {
        "" => "index.html",
        name => name,
    };
    match crate::FILES.iter().find(|(file, _)| *file == name) {
        Some((_, body)) => file(content_type(name), body),
        None => (StatusCode::NOT_FOUND, "Not found").into_response(),
    }
}

fn content_type(name: &str) -> &'static str {
    match name.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "json" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "mp3" => "audio/mpeg",
        "woff2" => "font/woff2",
        _ => "text/plain; charset=utf-8",
    }
}
