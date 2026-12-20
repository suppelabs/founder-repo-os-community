mod candidates;
mod cargo;
mod discovery;
#[cfg(all(target_os = "macos", not(portable)))]
mod engine;
#[cfg(any(not(target_os = "macos"), portable))]
#[path = "portable.rs"]
mod engine;
mod git;
mod listing;
mod mask;
mod score;
mod text;
use std::{
    cell::OnceCell,
    fs,
    io::Read,
    path::{Component, Path, PathBuf},
    thread,
};

struct Scan {
    root: PathBuf,
    candidates: std::cell::RefCell<Option<thread::JoinHandle<String>>>,
    cargo: std::cell::RefCell<Option<thread::JoinHandle<String>>>,
    discovery: std::cell::RefCell<Option<thread::JoinHandle<String>>>,
    physical: PathBuf,
    pending: std::sync::Mutex<Option<thread::JoinHandle<Option<&'static str>>>>,
}
thread_local! {static SCAN:OnceCell<Scan>=const{OnceCell::new()};}

fn access(root: &Path, op: &str, name: &str) -> Option<String> {
    if name.is_empty() || name.contains('\0') {
        return None;
    }
    if Path::new(name)
        .components()
        .any(|c| !matches!(c, Component::Normal(_) | Component::CurDir))
    {
        return None;
    }
    #[cfg(windows)]
    if name.contains(['\\', ':']) {
        return None;
    }
    let path = root.join(name);
    let mut checked = None;
    if op != "read" || !cfg!(target_os = "macos") {
        let mut current = root.to_owned();
        for component in Path::new(name).components() {
            current.push(component);
            let meta = current.symlink_metadata().ok()?;
            #[cfg(windows)]
            {
                use std::os::windows::fs::MetadataExt;
                if meta.file_attributes() & 0x400 != 0 {
                    return None;
                }
            }
            if meta.is_symlink() {
                return None;
            }
            checked = Some(meta);
        }
    }
    // Inspect relative to a canonical root. Darwin checks every component
    // atomically when opening a file. Never read a device or FIFO.
    if op == "read" {
        #[cfg(unix)]
        use std::os::unix::fs::OpenOptionsExt;
        if !path.symlink_metadata().ok()?.is_file() {
            return None;
        }
        let mut opts = fs::OpenOptions::new();
        opts.read(true);
        #[cfg(target_os = "macos")]
        opts.custom_flags(0x20000000 | 4);
        #[cfg(target_os = "linux")]
        opts.custom_flags(0x20000 | 0x800);
        #[cfg(windows)]
        {
            use std::os::windows::fs::OpenOptionsExt;
            opts.custom_flags(0x00200000);
        }
        let mut file = opts.open(path).ok()?;
        let meta = file.metadata().ok()?;
        if !meta.is_file() || meta.len() > 524288 {
            return None;
        }
        let mut bytes = Vec::with_capacity(meta.len() as usize + 1);
        (&mut file).take(524289).read_to_end(&mut bytes).ok()?;
        return (bytes.len() <= 524288).then(|| String::from_utf8_lossy(&bytes).into_owned());
    }
    let m = checked?;
    match op {
        "size" if m.is_file() => Some(m.len().to_string()),
        "type" => Some(
            if m.is_file() {
                "F"
            } else if m.is_dir() {
                "D"
            } else {
                "X"
            }
            .into(),
        ),
        "list" if m.is_dir() => {
            let mut names = vec![];
            for item in fs::read_dir(path).ok()? {
                let e = item.ok()?;
                let t = e.file_type().ok()?;
                let kind = if t.is_file() {
                    "F"
                } else if t.is_dir() {
                    "D"
                } else if t.is_symlink() {
                    "L"
                } else {
                    "X"
                };
                names.push(format!("{}{}", kind, e.file_name().to_str()?));
            }
            names.sort_unstable_by(|a, b| a[1..].cmp(&b[1..]));
            Some(names.join("\0"))
        }
        _ => None,
    }
}
fn request(op: &str, name: &str) -> String {
    SCAN.with(|cell| {
        let Some(s) = cell.get() else {
            return String::new();
        };
        match op {
            op if op.starts_with("cargo:") => {
                let body = access(&s.physical, "read", name).unwrap_or_default();
                mask::mask(&body, op[6..].parse().unwrap_or_default())
            }
            "discovery" => s
                .discovery
                .borrow_mut()
                .take()
                .expect("single scan")
                .join()
                .expect("discovery"),
            "rust" => s
                .cargo
                .borrow_mut()
                .take()
                .and_then(|j| j.join().ok())
                .unwrap_or_default(),
            "candidates" => s
                .candidates
                .borrow_mut()
                .take()
                .expect("single scan")
                .join()
                .expect("test files"),
            "jsonc" => text::clean(name).unwrap_or_default(),
            op if op.starts_with("link:") => text::resolve(&op[5..], name).unwrap_or_default(),
            "groupScore" => score::group(name).unwrap_or_default(),
            "gradeScore" => score::grade(name).unwrap_or_default(),
            "root" => s.root.to_string_lossy().into_owned(),
            "env" => s
                .pending
                .lock()
                .ok()
                .and_then(|mut p| p.take())
                .and_then(|p| p.join().ok())
                .flatten()
                .unwrap_or("unknown")
                .into(),
            _ => access(&s.physical, op, name).unwrap_or_default(),
        }
    })
}
fn main() -> Result<(), String> {
    #[cfg(all(target_os = "macos", npm_cli))]
    {
        use std::os::unix::process::CommandExt;
        let args: Vec<_> = std::env::args_os().skip(1).collect();
        let json = args.iter().filter(|a| *a == "--json").count();
        let paths = args
            .iter()
            .filter(|a| !a.to_string_lossy().starts_with('-'))
            .count();
        if json != 1 || paths > 1 || paths + json != args.len() {
            let path = std::env::current_exe()
                .and_then(|p| p.canonicalize())
                .map_err(|e| e.to_string())?;
            let cli = path.with_file_name("check.js");
            return Err(std::process::Command::new("node")
                .arg(cli)
                .args(args)
                .exec()
                .to_string());
        }
    }
    let mut target = None;
    #[cfg(target_os = "macos")]
    let mut git = if cfg!(npm_cli) && Path::new(env!("FRC_GIT")).is_file() {
        env!("FRC_GIT")
    } else {
        "git"
    };
    #[cfg(not(target_os = "macos"))]
    let git = "git";
    for arg in std::env::args().skip(1) {
        match arg.as_str() {
            "--json" => (),
            #[cfg(target_os = "macos")]
            "--apple-git" => git = env!("FRC_GIT"),
            p if !p.starts_with('-') && target.is_none() => target = Some(PathBuf::from(p)),
            _ => return Err("Usage: founder-repo-check [directory] [--json] [--apple-git]".into()),
        }
    }
    let root = std::path::absolute(target.unwrap_or_else(|| PathBuf::from(".")))
        .map_err(|_| "Invalid path")?;
    if !root.is_dir() || root.to_str().is_none() {
        return Err("Expected a UTF-8 directory".into());
    }
    let physical = root
        .canonicalize()
        .map_err(|_| "Cannot resolve directory")?;
    let dir = physical.clone();
    let pending = thread::spawn(move || git::inspect(&dir, git));
    let project = physical.clone();
    let discovery =
        std::cell::RefCell::new(Some(thread::spawn(move || discovery::discover(&project))));
    let project = physical.clone();
    let cargo = std::cell::RefCell::new(
        project
            .join("Cargo.toml")
            .is_file()
            .then(|| thread::spawn(move || cargo::inspect(&project))),
    );
    let project = physical.clone();
    let candidates =
        std::cell::RefCell::new(Some(thread::spawn(move || candidates::collect(&project))));
    SCAN.with(|c| {
        c.set(Scan {
            root,
            physical,
            candidates,
            cargo,
            discovery,
            pending: std::sync::Mutex::new(Some(pending)),
        })
        .ok()
    });
    let output = engine::evaluate(include_str!(env!("FRC_BUNDLE")))?;
    println!("{}", output);
    Ok(())
}
