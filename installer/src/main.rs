//! Clinic Calling System for Windows: one program that installs the app, runs
//! the shared queue on the host PC, updates and uninstalls.
//!
//!   ClinicCalling.exe                 asks: one PC, or several PCs
//!   --install single|shared           installs without asking
//!   --update                          installs this version the way it was set up before
//!   --uninstall [--keep-data | --delete-data]
//!   --serve [--port N] [--data DIR]   runs the shared queue (started by the shortcut)
//!           [--open-display]          and opens the patient display
//!
//! Options: --port N, --quiet (no windows; used by scripts), and
//! --test-dir DIR (keeps everything inside DIR; no registry or firewall changes)
#![windows_subsystem = "windows"]

mod queue;
mod server;
mod setup;
mod win;

use std::fmt::Write as _;
use std::io::Write as _;
use std::path::PathBuf;
use std::sync::OnceLock;

include!(concat!(env!("OUT_DIR"), "/files.rs"));

/// config.js: tells the pages which version they are
/// (`host`: this page is open on the host PC, which alone may change settings and make sound)
pub fn page_config(shared: bool, host: bool) -> String {
    let version = env!("CARGO_PKG_VERSION");
    format!("window.CLINIC_CONFIG = {{ offline: true, shared: {shared}, host: {host}, version: \"{version}\" }};\n")
}

static LOG_FILE: OnceLock<PathBuf> = OnceLock::new();

pub fn log(message: &str) {
    let Some(path) = LOG_FILE.get() else { return };
    if let Ok(mut file) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
        let _ = writeln!(file, "{}  {message}", chrono::Local::now().format("%Y-%m-%d %H:%M:%S"));
    }
}

/// Starts a log; a big one begins again
fn log_to(path: PathBuf) {
    if let Some(folder) = path.parent() {
        let _ = std::fs::create_dir_all(folder);
    }
    if std::fs::metadata(&path).is_ok_and(|m| m.len() > 1_000_000) {
        let _ = std::fs::remove_file(&path);
    }
    let _ = LOG_FILE.set(path);
}

#[derive(Default)]
pub struct Options {
    pub port: Option<u16>,
    pub quiet: bool,
    pub test_dir: Option<PathBuf>,
}

fn main() {
    std::process::exit(match run() {
        Ok(()) => 0,
        Err(message) => {
            log(&message);
            1
        }
    });
}

fn run() -> Result<(), String> {
    let mut options = Options::default();
    let mut action = String::new();
    let mut mode = None;
    let mut data = None;
    let mut keep_data = None;
    let mut rule = Vec::new();
    let mut open_display = false;

    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        let mut value = || args.next().ok_or_else(|| format!("{arg} needs a value"));
        match arg.as_str() {
            "--install" => {
                action = arg.clone();
                mode = Some(match value()?.as_str() {
                    "single" => setup::Mode::Single,
                    "shared" => setup::Mode::Shared,
                    other => return Err(format!("Unknown mode: {other}")),
                });
            }
            "--update" | "--uninstall" | "--serve" | "--firewall-remove" => action = arg,
            "--firewall-add" => {
                rule = vec![value()?, value()?];
                action = arg;
            }
            "--port" => options.port = Some(value()?.parse().map_err(|_| "Wrong port number")?),
            "--data" => data = Some(PathBuf::from(value()?)),
            "--test-dir" => options.test_dir = Some(PathBuf::from(value()?)),
            "--open-display" => open_display = true,
            "--quiet" => options.quiet = true,
            "--keep-data" => keep_data = Some(true),
            "--delete-data" => keep_data = Some(false),
            _ => {
                let mut message = String::new();
                let _ = write!(message, "Unknown option: {arg}");
                return Err(message);
            }
        }
    }

    // Started again as administrator by the installer, for this one step only
    if action == "--firewall-add" {
        return win::add_firewall_rule(&rule[0], &rule[1]).map_err(|e| e.to_string());
    }
    if action == "--firewall-remove" {
        return win::remove_firewall_rule().map_err(|e| e.to_string());
    }

    let setup = setup::Setup::new(options)?;
    if action == "--serve" {
        let data = data.unwrap_or_else(|| setup.server_data());
        log_to(data.join("server.log"));
        return server::run(setup.port(), &data, || {
            if open_display {
                setup.open_display();
            }
        });
    }
    log_to(setup.data_root().join("install.log"));
    match action.as_str() {
        "--uninstall" => setup.uninstall(keep_data),
        "--update" => setup.install(Some(setup.installed_mode())),
        _ => setup.install(mode),
    }
}
