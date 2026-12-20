// Port of the bounded test-file walk in bin/readiness.js. Include non-regular
// candidate names just like the reference. The reader rejects unsafe targets.
use std::path::Path;
fn candidate(path: &str) -> bool {
    let s = path.to_ascii_lowercase();
    let name = s.rsplit('/').next().unwrap();
    if s.ends_with("_test.go") || s.ends_with("_test.py") {
        return true;
    }
    if let Some(word) = name
        .strip_prefix("test_")
        .and_then(|n| n.strip_suffix(".py"))
    {
        return !word.is_empty() && word.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_');
    }
    let Some((stem, ext)) = name.rsplit_once('.') else {
        return false;
    };
    if !matches!(
        ext,
        "js" | "jsx"
            | "ts"
            | "tsx"
            | "cjs"
            | "cjsx"
            | "cts"
            | "ctsx"
            | "mjs"
            | "mjsx"
            | "mts"
            | "mtsx"
    ) {
        return false;
    }
    if s.split('/')
        .any(|p| matches!(p, "test" | "tests" | "__tests__"))
        && !s.contains(['\n', '\r', '\u{2028}', '\u{2029}'])
    {
        return true;
    }
    stem.split(['.', '_', '-'])
        .any(|token| matches!(token, "test" | "spec"))
}
fn walk(root: &Path, dir: &str, depth: u8, budget: &mut usize, out: &mut Vec<String>) {
    let listing =
        super::listing::list(root, if dir.is_empty() { "." } else { dir }).unwrap_or_default();
    let mut entries: Vec<_> = listing.split('\0').filter(|e| !e.is_empty()).collect();
    if entries.iter().any(|e| !e.is_ascii()) {
        entries.sort_unstable_by(|a, b| a[1..].encode_utf16().cmp(b[1..].encode_utf16()));
    }
    for entry in entries {
        if *budget == 0 {
            return;
        }
        *budget -= 1;
        let file = &entry[1..];
        if file.starts_with('.')
            || matches!(
                file,
                "node_modules" | "build" | "coverage" | "dist" | "vendor"
            )
        {
            continue;
        }
        let path = format!("{dir}{file}");
        if candidate(&path) {
            out.push(path)
        } else if depth > 0 && *budget > 0 && entry.starts_with('D') && !file.contains('.') {
            walk(root, &format!("{path}/"), depth - 1, budget, out)
        }
    }
}
pub fn collect(root: &Path) -> String {
    let mut files = vec![];
    let mut budget = 1200;
    walk(root, "", 4, &mut budget, &mut files);
    files.join("\0")
}
#[test]
fn patterns() {
    for p in [
        "a.test.ts",
        "dir/tests/module.js",
        "a.spec.foo.tsx",
        "Test_cart.py",
        "src/a_test.go",
        "foo-test.mjs",
    ] {
        assert!(candidate(p), "{p}")
    }
    for p in [
        "src/latest.ts",
        "test_.py",
        "a_test.rs",
        "foo.Testing.js",
        "unittest.ts",
    ] {
        assert!(!candidate(p), "{p}")
    }
}
