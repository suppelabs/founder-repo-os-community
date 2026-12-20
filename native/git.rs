use std::{
    io::{ErrorKind, Read},
    path::Path,
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};

fn query(root: &Path, git: &str, args: &[&str]) -> Option<(i32, Vec<u8>)> {
    let mut cmd = Command::new(git);
    for (key, _) in std::env::vars_os() {
        if key
            .to_string_lossy()
            .to_ascii_uppercase()
            .starts_with("GIT_")
        {
            cmd.env_remove(key);
        }
    }
    let mut proc = cmd
        .current_dir(root)
        .args(["--no-optional-locks", "-c", "core.fsmonitor=false"])
        .args(args)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .stdout(Stdio::piped())
        .spawn()
        .ok()?;
    let start = Instant::now();
    let mut pipe = proc.stdout.take()?.take(65537);
    let reader = thread::spawn(move || {
        let mut data = Vec::new();
        pipe.read_to_end(&mut data).ok()?;
        Some(data)
    });
    let status = loop {
        match proc.try_wait() {
            Ok(Some(s)) => break s.code()?,
            Ok(None) if start.elapsed() < Duration::from_secs(3) => {
                thread::sleep(Duration::from_micros(250))
            }
            _ => {
                let _ = proc.kill();
                let _ = proc.wait();
                return None;
            }
        }
    };
    let data = reader.join().ok()??;
    (data.len() <= 65536).then_some((status, data))
}

pub fn inspect(root: &Path, git: &str) -> Option<&'static str> {
    if !root.join(".git").exists() {
        return None;
    }
    let (dir, index, ignore) = thread::scope(|s| {
        let d = s.spawn(|| {
            query(
                root,
                git,
                &["rev-parse", "--is-inside-work-tree", "--show-prefix"],
            )
        });
        let i = s.spawn(|| query(root, git, &["ls-files", "-z", "--", ".env"]));
        let result = query(root, git, &["check-ignore", "--quiet", "--", ".env"]);
        (d.join().ok().flatten(), i.join().ok().flatten(), result)
    });
    let (0, prefix) = dir? else { return None };
    if prefix != b"true\n\n" && prefix != b"true\r\n\r\n" {
        return None;
    }
    let (0, paths) = index? else { return None };
    if !paths.is_empty() {
        return paths
            .split(|&v| v == 0)
            .any(|p| p == b".env")
            .then_some("tracked");
    }
    match root.join(".env").symlink_metadata() {
        Ok(m) if m.is_file() => (),
        Err(e) if e.kind() == ErrorKind::NotFound => (),
        _ => return None,
    }
    match ignore?.0 {
        0 => Some("ignored"),
        1 => Some("unignored"),
        _ => None,
    }
}
