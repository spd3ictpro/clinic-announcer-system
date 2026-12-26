//! Puts the web app's files inside the program, and gives it an icon.

use std::fs;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};

const PAGES: &[&str] = &[
    "index.html", "settings.html", "display.html", "speaker.html", "privacy.html", "terms.html", "legal.js", "style.css", "display.css",
    "script.js", "display.js", "sw.js", "manifest.json",
];

fn add_folder(folder: &Path, files: &mut Vec<PathBuf>) {
    let mut entries: Vec<_> = fs::read_dir(folder).unwrap().map(|e| e.unwrap().path()).collect();
    entries.sort();
    for path in entries {
        if path.is_dir() {
            add_folder(&path, files);
        } else if path.extension().is_none_or(|e| e != "bat") {
            files.push(path);
        }
    }
}

fn main() {
    let app = Path::new(&std::env::var("CARGO_MANIFEST_DIR").unwrap()).parent().unwrap().to_path_buf();
    let out = PathBuf::from(std::env::var("OUT_DIR").unwrap());

    let mut files: Vec<PathBuf> = PAGES.iter().map(|p| app.join(p)).collect();
    add_folder(&app.join("assets"), &mut files);
    println!("cargo:rerun-if-changed={}", app.join("assets").display());

    let mut hash = DefaultHasher::new();
    let mut code = String::from("pub static FILES: &[(&str, &[u8])] = &[\n");
    for file in &files {
        println!("cargo:rerun-if-changed={}", file.display());
        let name = file.strip_prefix(&app).unwrap().to_str().unwrap().replace('\\', "/");
        (&name, fs::read(file).unwrap()).hash(&mut hash);
        code += &format!("    ({name:?}, include_bytes!({:?})),\n", file.to_str().unwrap());
    }
    code += "];\n";
    // Changes with every version of the pages, so open pages know when to reload
    let version = std::env::var("CARGO_PKG_VERSION").unwrap();
    code += &format!("pub const BUILD: &str = \"{version}-{:016x}\";\n", hash.finish());
    fs::write(out.join("files.rs"), code).unwrap();

    // An .ico that wraps the 256x256 PNG
    let png = fs::read(app.join("assets/icon.png")).unwrap();
    let mut ico = vec![0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 32, 0];
    ico.extend((png.len() as u32).to_le_bytes());
    ico.extend(22u32.to_le_bytes());
    ico.extend(png);
    let ico_path = out.join("app.ico");
    fs::write(&ico_path, ico).unwrap();

    winresource::WindowsResource::new()
        .set_icon(ico_path.to_str().unwrap())
        .set("ProductName", "Clinic Calling System")
        .set("FileDescription", "Clinic Calling System")
        .set_manifest(
            r#"<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
<trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges>
<requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo>
<dependency><dependentAssembly><assemblyIdentity type="win32" name="Microsoft.Windows.Common-Controls"
 version="6.0.0.0" processorArchitecture="*" publicKeyToken="6595b64144ccf1df" language="*"/></dependentAssembly></dependency>
<application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings>
<dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
</windowsSettings></application></assembly>"#,
        )
        .compile()
        .unwrap();
}
