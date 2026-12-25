//! The Windows parts: dialogs, shortcuts, firewall, processes and the list of
//! installed apps.

use std::ffi::OsString;
use std::io;
use std::os::windows::ffi::OsStringExt;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

use windows::Win32::Foundation::{CloseHandle, HANDLE, VARIANT_TRUE, WAIT_OBJECT_0};
use windows::Win32::NetworkManagement::WindowsFirewall::*;
use windows::Win32::Networking::NetworkListManager::*;
use windows::Win32::System::Com::*;
use windows::Win32::System::Diagnostics::ToolHelp::*;
use windows::Win32::System::Threading::*;
use windows::Win32::UI::Controls::*;
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::{IDCANCEL, SW_HIDE};
use windows::core::{BSTR, HSTRING, Interface, PCWSTR, PWSTR, Result, w};
use winreg::RegKey;
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

const RULE: &str = "Clinic Calling System (shared queue)";
const UNINSTALL_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\ClinicCalling";

fn com() {
    // Already started is fine
    let _ = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
}

// ---- Dialogs ----

/// Shows a dialog and returns the chosen button, or None when it is closed
fn dialog(title: &str, heading: &str, text: &str, buttons: &[(i32, &str)], default: i32, error: bool) -> Option<i32> {
    let (title, heading, text) = (HSTRING::from(title), HSTRING::from(heading), HSTRING::from(text));
    let labels: Vec<_> = buttons.iter().map(|(id, label)| (*id, HSTRING::from(*label))).collect();
    let buttons: Vec<_> = labels
        .iter()
        .map(|(id, label)| TASKDIALOG_BUTTON { nButtonID: *id, pszButtonText: PCWSTR(label.as_ptr()) })
        .collect();
    let links = if buttons.is_empty() { TASKDIALOG_FLAGS(0) } else { TDF_USE_COMMAND_LINKS };
    let mut config = TASKDIALOGCONFIG {
        cbSize: size_of::<TASKDIALOGCONFIG>() as u32,
        dwFlags: TDF_ALLOW_DIALOG_CANCELLATION | TDF_SIZE_TO_CONTENT | links,
        dwCommonButtons: if buttons.is_empty() { TDCBF_OK_BUTTON } else { TDCBF_CANCEL_BUTTON },
        pszWindowTitle: PCWSTR(title.as_ptr()),
        pszMainInstruction: PCWSTR(heading.as_ptr()),
        pszContent: PCWSTR(text.as_ptr()),
        cButtons: buttons.len() as u32,
        pButtons: buttons.as_ptr(),
        nDefaultButton: default,
        ..Default::default()
    };
    config.Anonymous1.pszMainIcon = if error { TD_ERROR_ICON } else { TD_INFORMATION_ICON };
    let mut chosen = 0;
    unsafe { TaskDialogIndirect(&config, Some(&mut chosen), None, None) }.ok()?;
    (chosen != IDCANCEL.0 && chosen != 0).then_some(chosen)
}

pub fn message(title: &str, heading: &str, text: &str, error: bool) {
    dialog(title, heading, text, &[], 0, error);
}

/// Some(true) = several PCs, Some(false) = one PC
pub fn choose_mode(title: &str, shared_now: bool) -> Option<bool> {
    let buttons = [
        (101, "One PC\nOne person calls from this PC."),
        (102, "Several PCs (shared queue)\nInstall on the main PC only. The other staff PCs open it in Chrome."),
    ];
    let text = "Patient data and settings from an earlier installation are kept.";
    let default = if shared_now { 102 } else { 101 };
    dialog(title, "How many PCs will call patients?", text, &buttons, default, false).map(|button| button == 102)
}

/// Some(true) = keep the data, Some(false) = delete it
pub fn choose_uninstall(title: &str) -> Option<bool> {
    let buttons = [
        (101, "Uninstall and keep the data\nPatient data and settings are there if you install again."),
        (102, "Uninstall and delete the data\nThis cannot be undone."),
    ];
    dialog(title, "Uninstall the Clinic Calling System?", "", &buttons, 101, false).map(|button| button == 101)
}

// ---- Folders and shortcuts ----

#[derive(Clone, Copy, Debug)]
pub enum Folder {
    Desktop,
    Programs,
    Startup,
}

pub fn known_folder(folder: Folder) -> Result<PathBuf> {
    let id = match folder {
        Folder::Desktop => &FOLDERID_Desktop,
        Folder::Programs => &FOLDERID_Programs,
        Folder::Startup => &FOLDERID_Startup,
    };
    unsafe {
        let text: PWSTR = SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None)?;
        let path = PathBuf::from(OsString::from_wide(text.as_wide()));
        CoTaskMemFree(Some(text.as_ptr() as *const _));
        Ok(path)
    }
}

pub struct Shortcut<'a> {
    pub target: &'a Path,
    pub args: &'a str,
    pub icon: &'a Path,
    pub folder: &'a Path,
    pub description: &'a str,
}

pub fn create_shortcut(path: &Path, shortcut: &Shortcut) -> Result<()> {
    com();
    unsafe {
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        link.SetPath(&HSTRING::from(shortcut.target))?;
        link.SetArguments(&HSTRING::from(shortcut.args))?;
        link.SetIconLocation(&HSTRING::from(shortcut.icon), 0)?;
        link.SetWorkingDirectory(&HSTRING::from(shortcut.folder))?;
        link.SetDescription(&HSTRING::from(shortcut.description))?;
        link.cast::<IPersistFile>()?.Save(&HSTRING::from(path), true)
    }
}

/// C:\a b\index.html -> file:///C:/a%20b/index.html
pub fn file_address(path: &Path) -> String {
    let mut address = String::from("file:///");
    for byte in path.to_string_lossy().replace('\\', "/").bytes() {
        if byte.is_ascii_alphanumeric() || b"/:._-~".contains(&byte) {
            address.push(byte as char);
        } else {
            address += &format!("%{byte:02X}");
        }
    }
    address
}

pub fn same_path(a: &Path, b: &Path) -> bool {
    a.to_string_lossy().to_lowercase() == b.to_string_lossy().to_lowercase()
}

/// Google Chrome, or Microsoft Edge without it
pub fn find_browser(local: &Path) -> Option<PathBuf> {
    let program_files = |name| std::env::var_os(name).map(PathBuf::from).unwrap_or_default();
    for (exe, path) in [("chrome.exe", r"Google\Chrome\Application"), ("msedge.exe", r"Microsoft\Edge\Application")] {
        for root in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
            let key = format!(r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\{exe}");
            if let Ok(found) = RegKey::predef(root).open_subkey(key).and_then(|k| k.get_value::<String, _>("")) {
                let found = PathBuf::from(found.trim_matches('"'));
                if found.is_file() {
                    return Some(found);
                }
            }
        }
        for folder in [program_files("ProgramFiles"), program_files("ProgramFiles(x86)"), local.to_path_buf()] {
            let found = folder.join(path).join(exe);
            if found.is_file() {
                return Some(found);
            }
        }
    }
    None
}

// ---- Processes ----

pub fn start(exe: &Path, args: &str) -> io::Result<()> {
    let folder = exe.parent().unwrap_or(Path::new("."));
    Command::new(exe).raw_arg(args).current_dir(folder).spawn().map(|_| ())
}

/// Stops running copies of exactly these programs, but not this one
pub fn stop_programs(programs: &[PathBuf]) {
    unsafe {
        let Ok(list) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return };
        let mut entry = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut more = Process32FirstW(list, &mut entry).is_ok();
        while more {
            if entry.th32ProcessID != std::process::id() {
                stop_if_listed(entry.th32ProcessID, programs);
            }
            more = Process32NextW(list, &mut entry).is_ok();
        }
        let _ = CloseHandle(list);
    }
}

unsafe fn stop_if_listed(id: u32, programs: &[PathBuf]) {
    unsafe {
        let access = PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE | PROCESS_SYNCHRONIZE;
        let Ok(process) = OpenProcess(access, false, id) else { return };
        let mut name = [0u16; 1024];
        let mut length = name.len() as u32;
        if QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, PWSTR(name.as_mut_ptr()), &mut length).is_ok() {
            let path = PathBuf::from(OsString::from_wide(&name[..length as usize]));
            if programs.iter().any(|p| same_path(p, &path)) && TerminateProcess(process, 0).is_ok() {
                WaitForSingleObject(process, 10_000);
            }
        }
        let _ = CloseHandle(process);
    }
}

/// Runs a program after Windows asked for permission. False when it was refused or failed.
pub fn run_as_admin(exe: &Path, args: &str) -> bool {
    com();
    let (file, args) = (HSTRING::from(exe), HSTRING::from(args));
    let mut info = SHELLEXECUTEINFOW {
        cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
        fMask: SEE_MASK_NOCLOSEPROCESS,
        lpVerb: w!("runas"),
        lpFile: PCWSTR(file.as_ptr()),
        lpParameters: PCWSTR(args.as_ptr()),
        nShow: SW_HIDE.0,
        ..Default::default()
    };
    unsafe {
        if ShellExecuteExW(&mut info).is_err() || info.hProcess == HANDLE::default() {
            return false;
        }
        let mut code = 1;
        let finished = WaitForSingleObject(info.hProcess, 60_000) == WAIT_OBJECT_0;
        let known = GetExitCodeProcess(info.hProcess, &mut code).is_ok();
        let _ = CloseHandle(info.hProcess);
        finished && known && code == 0
    }
}

// ---- Network ----

fn firewall_rules() -> Result<INetFwRules> {
    com();
    unsafe { CoCreateInstance::<_, INetFwPolicy2>(&NetFwPolicy2, None, CLSCTX_INPROC_SERVER)?.Rules() }
}

pub fn firewall_rule_exists(port: u16, exe: &Path) -> bool {
    let check = || -> Result<bool> {
        unsafe {
            let rule = firewall_rules()?.Item(&BSTR::from(RULE))?;
            let program = PathBuf::from(String::from_utf16_lossy(&rule.ApplicationName()?));
            Ok(String::from_utf16_lossy(&rule.LocalPorts()?) == port.to_string() && same_path(&program, exe))
        }
    };
    check().unwrap_or(false)
}

/// Lets PCs on the same private network reach this program on one port. Needs administrator rights.
pub fn add_firewall_rule(port: &str, exe: &str) -> Result<()> {
    remove_firewall_rule()?;
    unsafe {
        let rules = firewall_rules()?;
        let rule: INetFwRule = CoCreateInstance(&NetFwRule, None, CLSCTX_INPROC_SERVER)?;
        rule.SetName(&BSTR::from(RULE))?;
        rule.SetApplicationName(&BSTR::from(exe))?;
        rule.SetProtocol(NET_FW_IP_PROTOCOL_TCP.0)?;
        rule.SetLocalPorts(&BSTR::from(port))?;
        rule.SetRemoteAddresses(&BSTR::from("LocalSubnet"))?;
        rule.SetDirection(NET_FW_RULE_DIR_IN)?;
        rule.SetProfiles(NET_FW_PROFILE2_DOMAIN.0 | NET_FW_PROFILE2_PRIVATE.0)?;
        rule.SetAction(NET_FW_ACTION_ALLOW)?;
        rule.SetEnabled(VARIANT_TRUE)?;
        rules.Add(&rule)
    }
}

pub fn remove_firewall_rule() -> Result<()> {
    unsafe {
        let rules = firewall_rules()?;
        // Remove() takes one at a time and doesn't mind a missing rule
        while rules.Item(&BSTR::from(RULE)).is_ok() {
            rules.Remove(&BSTR::from(RULE))?;
        }
        Ok(())
    }
}

/// Is a connected network marked Public in Windows? Its firewall then blocks the other PCs.
pub fn on_public_network() -> bool {
    com();
    let check = || -> Result<bool> {
        unsafe {
            let manager: INetworkListManager = CoCreateInstance(&NetworkListManager, None, CLSCTX_ALL)?;
            let networks = manager.GetNetworks(NLM_ENUM_NETWORK_CONNECTED)?;
            loop {
                let mut next = [None];
                let mut count = 0;
                networks.Next(&mut next, Some(&mut count))?;
                match next[0].take() {
                    Some(network) if network.GetCategory()? == NLM_NETWORK_CATEGORY_PUBLIC => return Ok(true),
                    Some(_) => {}
                    None => return Ok(false),
                }
            }
        }
    };
    check().unwrap_or(false)
}

// ---- Windows Settings > Installed apps ----

pub fn register_uninstall(name: &str, exe: &Path, version: &str) -> io::Result<()> {
    let (key, _) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(UNINSTALL_KEY)?;
    let exe = exe.display();
    key.set_value("DisplayName", &name)?;
    key.set_value("DisplayVersion", &version)?;
    key.set_value("Publisher", &"spd3ictpro")?;
    key.set_value("DisplayIcon", &format!("{exe}"))?;
    key.set_value("UninstallString", &format!("\"{exe}\" --uninstall"))?;
    key.set_value("NoModify", &1u32)?;
    key.set_value("NoRepair", &1u32)
}

pub fn unregister_uninstall() {
    let _ = RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all(UNINSTALL_KEY);
}
