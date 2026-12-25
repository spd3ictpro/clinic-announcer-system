//! Install, update and uninstall. No administrator rights are needed, except
//! once to let the other staff PCs through the firewall.
//!
//! One PC: the pages are copied to the PC and open straight from files.
//! Several PCs: this program stays on the host PC as the shared queue's server.
//! Patient data is kept outside the app folder, so an update never touches it.

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

use serde_json::{Value, json};

use crate::win::{self, Shortcut};
use crate::{FILES, Options, log, server};

const APP: &str = "Clinic Calling System";
const DISPLAY: &str = "Clinic Patient Display";
const SERVER: &str = "Clinic Calling Server";
const EXE: &str = "ClinicCalling.exe";
// The patient display may speak without a click first. Its shortcuts share one browser with the app, so all need it.
const SOUND: &str = " --autoplay-policy=no-user-gesture-required";
const DEFAULT_PORT: u16 = 8080;

#[derive(Clone, Copy, PartialEq)]
pub enum Mode {
    Single,
    Shared,
}

pub struct Setup {
    options: Options,
    local: PathBuf,
}

type Done = Result<(), String>;

fn because(what: &str) -> impl Fn(std::io::Error) -> String + '_ {
    move |error| format!("{what}: {error}")
}

/// A program that was just stopped can hold its files for a moment
fn remove_folder(folder: &Path) -> Done {
    for _ in 0..40 {
        match fs::remove_dir_all(folder) {
            Ok(()) => return Ok(()),
            Err(error) if error.kind() == ErrorKind::NotFound => return Ok(()),
            Err(_) => std::thread::sleep(Duration::from_millis(250)),
        }
    }
    Err(format!("Could not delete {}. Close the app and try again.", folder.display()))
}

impl Setup {
    pub fn new(options: Options) -> Result<Self, String> {
        let local = match &options.test_dir {
            Some(folder) => folder.clone(),
            None => PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("LOCALAPPDATA is not set")?),
        };
        Ok(Setup { options, local })
    }

    pub fn data_root(&self) -> PathBuf {
        self.local.join("ClinicCalling")
    }

    pub fn server_data(&self) -> PathBuf {
        self.data_root().join("server")
    }

    fn app_dir(&self) -> PathBuf {
        self.local.join("Programs").join("ClinicCalling")
    }

    fn testing(&self) -> bool {
        self.options.test_dir.is_some()
    }

    /// Written for a shared install only: { "port": 8080 }
    fn saved(&self) -> Option<Value> {
        let text = fs::read_to_string(self.app_dir().join("server.json")).ok()?;
        serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()
    }

    pub fn installed_mode(&self) -> Mode {
        if self.saved().is_some() { Mode::Shared } else { Mode::Single }
    }

    pub fn port(&self) -> u16 {
        let saved = || self.saved()?["port"].as_u64()?.try_into().ok();
        self.options.port.or_else(saved).unwrap_or(DEFAULT_PORT)
    }

    /// (folder, name) of every shortcut an install can have made
    fn shortcut(&self, folder: win::Folder, name: &str) -> Result<PathBuf, String> {
        let folder = match &self.options.test_dir {
            Some(test) => test.join(format!("{folder:?}")),
            None => win::known_folder(folder).map_err(|e| e.to_string())?,
        };
        fs::create_dir_all(&folder).map_err(because("Could not open the shortcut folder"))?;
        Ok(folder.join(format!("{name}.lnk")))
    }

    // ---- Install ----

    pub fn install(&self, mode: Option<Mode>) -> Done {
        let mode = match mode {
            Some(mode) => mode,
            None if self.options.quiet => self.installed_mode(),
            None => match win::choose_mode(APP, self.installed_mode() == Mode::Shared) {
                Some(true) => Mode::Shared,
                Some(false) => Mode::Single,
                None => return Ok(()), // closed
            },
        };
        let result = self.install_as(mode);
        if !self.options.quiet {
            match &result {
                Ok(message) => win::message(APP, "Installed", message, false),
                Err(message) => win::message(APP, "The installation did not finish", message, true),
            }
        }
        result.map(|_| ())
    }

    fn install_as(&self, mode: Mode) -> Result<String, String> {
        log(&format!("Install started: {}", if mode == Mode::Shared { "several PCs" } else { "one PC" }));
        let browser = win::find_browser(&self.local)
            .ok_or("Google Chrome or Microsoft Edge was not found. Install Chrome, then run this again.")?;
        let app = self.app_dir();
        self.stop_server();
        let port = if mode == Mode::Shared { self.free_port()? } else { 0 };

        // Files from an earlier version, also the ones of the older installer
        fs::create_dir_all(&app).map_err(because("Could not create the app folder"))?;
        remove_folder(&app.join("assets"))?;
        remove_folder(&app.join("python"))?;
        let old = ["server.json", "server.py", "shared.py", "shared.js", "config.js", "version.txt"];
        for name in FILES.iter().map(|(name, _)| *name).chain(old) {
            let _ = fs::remove_file(app.join(name));
        }

        let exe = app.join(EXE);
        let this = std::env::current_exe().map_err(because("Could not find this program"))?;
        if !win::same_path(&this, &exe) {
            fs::copy(&this, &exe).map_err(because("Could not copy the program"))?;
        }

        let message = match mode {
            Mode::Single => self.install_single(&app, &browser, &exe)?,
            Mode::Shared => self.install_shared(&app, &browser, &exe, port)?,
        };
        if !self.testing() {
            win::register_uninstall(APP, &exe, env!("CARGO_PKG_VERSION")).map_err(because("Could not register the app"))?;
        }
        log("Install finished");
        Ok(message)
    }

    fn browser_args(&self, address: &str, more: &str) -> String {
        let profile = self.data_root().join("profile");
        format!(
            "--app={address} --user-data-dir=\"{}\" --no-first-run --no-default-browser-check{more}",
            profile.display()
        )
    }

    fn display_args(&self, port: u16) -> String {
        self.browser_args(&format!("http://localhost:{port}/display.html"), SOUND)
    }

    /// When someone signs in to Windows on the host PC
    pub fn open_display(&self) {
        let opened = win::find_browser(&self.local).map(|b| win::start(&b, &self.display_args(self.port())));
        if !matches!(opened, Some(Ok(()))) {
            log("Could not open the patient display");
        }
    }

    fn app_shortcuts(&self, browser: &Path, exe: &Path, args: &str) -> Done {
        for folder in [win::Folder::Desktop, win::Folder::Programs] {
            self.make_shortcut(folder, APP, browser, args, exe)?;
        }
        Ok(())
    }

    fn make_shortcut(&self, folder: win::Folder, name: &str, target: &Path, args: &str, icon: &Path) -> Done {
        let path = self.shortcut(folder, name)?;
        let shortcut = Shortcut { target, args, icon, folder: &self.app_dir(), description: name };
        win::create_shortcut(&path, &shortcut).map_err(|e| format!("Could not create a shortcut: {e}"))
    }

    fn remove_shortcuts(&self, names: &[&str]) {
        for folder in [win::Folder::Desktop, win::Folder::Programs, win::Folder::Startup] {
            for name in names {
                if let Ok(path) = self.shortcut(folder, name) {
                    let _ = fs::remove_file(path);
                }
            }
        }
    }

    fn install_single(&self, app: &Path, browser: &Path, exe: &Path) -> Result<String, String> {
        for (name, body) in FILES {
            let path = app.join(name);
            if let Some(folder) = path.parent() {
                fs::create_dir_all(folder).map_err(because("Could not create a folder"))?;
            }
            fs::write(&path, body).map_err(because("Could not copy the app"))?;
        }
        fs::write(app.join("config.js"), crate::page_config(false, true)).map_err(because("Could not copy the app"))?;
        self.remove_shortcuts(&[DISPLAY, SERVER]);
        self.app_shortcuts(browser, exe, &self.browser_args(&win::file_address(&app.join("index.html")), ""))?;
        Ok(format!(
            "Open it with the “{APP}” shortcut on the Desktop.\n\n\
             It works without internet. To announce names in Malay, add the Malay voice in Windows once: \
             see Settings in the app."
        ))
    }

    fn install_shared(&self, app: &Path, browser: &Path, exe: &Path, port: u16) -> Result<String, String> {
        let saved = json!({ "port": port }).to_string();
        fs::write(app.join("server.json"), saved).map_err(because("Could not save the settings"))?;

        let allowed = self.testing() || win::firewall_rule_exists(port, exe) || {
            if !self.options.quiet {
                let text = "Windows will now ask for permission, so the other staff PCs can connect to this one. Choose Yes.";
                win::message(APP, "Let the other PCs connect", text, false);
            }
            let args = format!("--firewall-add {port} \"{}\"", exe.display());
            win::run_as_admin(exe, &args)
        };
        if !allowed {
            log("The firewall rule was not added");
        }

        let mut serve_args = format!("--serve --port {port} --data \"{}\"", self.server_data().display());
        if let Some(test) = &self.options.test_dir {
            serve_args += &format!(" --test-dir \"{}\"", test.display());
        }
        win::start(exe, &serve_args).map_err(because("Could not start the shared queue"))?;
        if !(0..40).any(|_| {
            std::thread::sleep(Duration::from_millis(250));
            server::port_in_use(port)
        }) {
            let log = self.server_data().join("server.log");
            return Err(format!("The shared queue did not start. Details: {}", log.display()));
        }

        self.app_shortcuts(browser, exe, &self.browser_args(&format!("http://localhost:{port}/"), SOUND))?;
        self.make_shortcut(win::Folder::Desktop, DISPLAY, browser, &self.display_args(port), exe)?;
        // Nobody may be at the host PC to open the display, and without it no one can call
        self.make_shortcut(win::Folder::Startup, SERVER, exe, &format!("{serve_args} --open-display"), exe)?;

        let addresses = server::lan_addresses(port);
        let addresses = if addresses.is_empty() {
            "    (this PC is not on a network yet)".to_string()
        } else {
            addresses.iter().map(|a| format!("    {a}")).collect::<Vec<_>>().join("\n")
        };
        let mut message = format!(
            "1. On this PC, open “{DISPLAY}” and drag it to the TV. It makes the sound, \
             and opens by itself when someone signs in to Windows.\n\n\
             2. On the other staff PCs, open this address in Chrome:\n{addresses}\n\n\
             Settings can only be changed on this PC. Keep it on and signed in, and ask your IT to give it a fixed network address. \
             There is no password: use the staff network only, not the patient Wi-Fi."
        );
        if !allowed {
            message += "\n\nThe permission was not given, so the other PCs cannot connect. Run this again and choose Yes.";
        }
        if win::on_public_network() {
            message += "\n\nWindows treats this network as Public, which blocks the other PCs. If this is the staff \
                        network, set it to Private in Windows Settings > Network & internet.";
        }
        Ok(message)
    }

    /// The port set up before, or the first free one, so other programs don't get in the way
    fn free_port(&self) -> Result<u16, String> {
        let wanted = self.port();
        if !server::port_in_use(wanted) {
            return Ok(wanted);
        }
        // The other PCs already use the saved address, so don't change that by itself
        if self.options.port.is_none()
            && self.saved().is_none()
            && let Some(port) = (wanted + 1..wanted + 20).find(|p| !server::port_in_use(*p))
        {
            return Ok(port);
        }
        Err(format!("Another program on this PC uses port {wanted}. Close it, then run this again."))
    }

    /// Only the server in the app folder, also the Python one of the older installer
    fn stop_server(&self) {
        let app = self.app_dir();
        win::stop_programs(&[app.join(EXE), app.join("python").join("pythonw.exe")]);
    }

    // ---- Uninstall ----

    pub fn uninstall(&self, keep_data: Option<bool>) -> Done {
        let this = std::env::current_exe().map_err(because("Could not find this program"))?;
        let keep_data = match keep_data {
            Some(keep) => keep,
            None if self.options.quiet => true,
            None => match win::choose_uninstall(APP) {
                Some(keep) => keep,
                None => return Ok(()),
            },
        };
        // A running program can't delete its own folder, so a copy does it
        if this.starts_with(self.app_dir()) {
            let copy = std::env::temp_dir().join("ClinicCalling-uninstall.exe");
            fs::copy(&this, &copy).map_err(because("Could not start the uninstaller"))?;
            let mut command = Command::new(copy);
            command.args(["--uninstall", if keep_data { "--keep-data" } else { "--delete-data" }]);
            if self.options.quiet {
                command.arg("--quiet");
            }
            if let Some(test) = &self.options.test_dir {
                command.arg("--test-dir").arg(test);
            }
            command.current_dir(std::env::temp_dir()).spawn().map_err(because("Could not start the uninstaller"))?;
            return Ok(());
        }

        let result = self.remove(keep_data);
        if !self.options.quiet {
            match &result {
                Ok(()) if keep_data => win::message(APP, "Uninstalled", "The patient data and settings were kept.", false),
                Ok(()) => win::message(APP, "Uninstalled", "The patient data and settings were deleted.", false),
                Err(message) => win::message(APP, "The uninstall did not finish", message, true),
            }
        }
        result
    }

    fn remove(&self, keep_data: bool) -> Done {
        let exe = self.app_dir().join(EXE);
        self.stop_server();
        if !self.testing() && win::firewall_rule_exists(self.port(), &exe) {
            let this = std::env::current_exe().map_err(because("Could not find this program"))?;
            win::run_as_admin(&this, "--firewall-remove");
        }
        self.remove_shortcuts(&[APP, DISPLAY, SERVER]);
        remove_folder(&self.app_dir())?;
        if !self.testing() {
            win::unregister_uninstall();
        }
        if !keep_data {
            remove_folder(&self.data_root())?;
        }
        Ok(())
    }
}
