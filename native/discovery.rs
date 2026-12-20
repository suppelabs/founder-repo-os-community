// The same breadth-first order, limits and skip rules as bin/ecosystems.js.
// File names contain no NUL. The first field records incomplete discovery.
use std::{collections::VecDeque, path::Path};
fn skip(s: &str) -> bool {
    s.starts_with('.')
        || matches!(
            s,
            "node_modules"
                | "build"
                | "target"
                | "vendor"
                | "dist"
                | "bin"
                | "obj"
                | "coverage"
                | "example"
                | "examples"
                | "fixture"
                | "fixtures"
                | "pods"
        )
}
fn manifest(s: &str, lower: &str) -> bool {
    matches!(
        s,
        "pom.xml"
            | "build.gradle"
            | "build.gradle.kts"
            | "composer.json"
            | "phpunit.xml"
            | "phpunit.xml.dist"
            | "Gemfile"
            | "Rakefile"
            | "Package.swift"
    ) || [".csproj", ".sln", ".slnx"]
        .iter()
        .any(|e| lower.ends_with(e))
        || s.ends_with(".gemspec")
        || s.ends_with(".xcodeproj")
}
pub fn discover(root: &Path) -> String {
    let mut queue = VecDeque::from([String::new()]);
    let mut out = String::new();
    let mut remaining = 4000;
    let mut limited = false;
    'walk: while let Some(dir) = queue.pop_front() {
        let listing =
            super::listing::list(root, if dir.is_empty() { "." } else { &dir }).unwrap_or_default();
        let mut entries: Vec<_> = listing
            .split('\0')
            .filter(|e| e.starts_with(['D', 'F']))
            .collect();
        // Match JavaScript string ordering even for non-BMP names.
        if !entries.iter().all(|e| e.is_ascii()) {
            entries.sort_unstable_by(|a, b| a[1..].encode_utf16().cmp(b[1..].encode_utf16()));
        }
        for e in entries {
            if remaining == 0 {
                break 'walk;
            }
            remaining -= 1;
            let file = &e[1..];
            let lower = file.to_ascii_lowercase();
            if skip(&lower) {
                continue;
            }
            let source = file != "Package.swift"
                && matches!(
                    lower.rsplit_once('.').map(|x| x.1),
                    Some("java" | "cs" | "php" | "rb" | "swift")
                );
            if source || manifest(file, &lower) {
                out.push('\0');
                out.push_str(&dir);
                out.push_str(file);
            }
            if !source && e.starts_with('D') {
                if dir.matches('/').count() < 11 && queue.len() < 1000 {
                    queue.push_back(format!("{dir}{file}/"))
                } else {
                    limited = true
                }
            }
        }
    }
    out.insert(0, if limited || remaining == 0 { '1' } else { '0' });
    out
}
#[test]
fn filters() {
    assert!(skip("fixtures") && skip(".git") && !skip("src"));
    assert!(manifest("Package.swift", "package.swift") && manifest("Lib.SLN", "lib.sln"));
}
