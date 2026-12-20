// Static Rust evidence. Do not execute Cargo, build scripts or repository code.
use std::{collections::VecDeque, path::Path};
fn ws(c: char) -> bool {
    (c.is_whitespace() && c != '\u{85}') || c == '\u{feff}'
}
fn word(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '_'
}
fn attribute(line: &str) -> bool {
    let Some(rest) = line
        .trim_start_matches([' ', '\t'])
        .strip_prefix('#')
        .map(|s| s.trim_start_matches(ws))
        .and_then(|s| s.strip_prefix('['))
    else {
        return false;
    };
    let mut s = rest.trim_start_matches(ws);
    loop {
        let token = s.trim_start_matches(word);
        if s.len() == token.len() {
            return false;
        }
        if let Some(t) = token.strip_prefix("::") {
            s = t;
            continue;
        }
        if &s[..s.len() - token.len()] != "test" {
            return false;
        }
        s = token.trim_start_matches(ws);
        break;
    }
    if let Some(t) = s.strip_prefix('(') {
        let Some((args, _)) = t.split_once(']') else {
            return false;
        };
        return !args.contains('\n') && args.trim_end_matches(ws).ends_with(')');
    }
    s.starts_with(']')
}
fn signals(code: &str) -> (usize, bool) {
    if !code.contains("test") {
        return (0, false);
    }
    let count = std::iter::once(0)
        .chain(
            code.match_indices(['\n', '\r', '\u{2028}', '\u{2029}'])
                .map(|(i, c)| i + c.len()),
        )
        .filter(|&i| attribute(&code[i..]))
        .count();
    let assertion = count > 0
        && code.match_indices('!').any(|(i, _)| {
            if !code[i + 1..]
                .trim_start_matches(ws)
                .starts_with(['(', '[', '{'])
            {
                return false;
            }
            let name = code[..i].rsplit(|c| !word(c)).next().unwrap_or("");
            matches!(
                name,
                "assert"
                    | "assert_eq"
                    | "assert_ne"
                    | "assert_matches"
                    | "prop_assert"
                    | "prop_assert_eq"
                    | "prop_assert_ne"
                    | "assert_abs_diff_eq"
            )
        });
    (count, assertion)
}
pub fn inspect(root: &Path) -> String {
    let mut queue = VecDeque::from([String::new()]);
    let (mut remaining, mut budget) = (8 * 1024 * 1024, 6000);
    let (mut manifests, mut tests, mut assertions, mut limited) = (0, 0, false, false);
    'scan: while let Some(dir) = queue.pop_front() {
        let raw =
            super::listing::list(root, if dir.is_empty() { "." } else { &dir }).unwrap_or_default();
        let mut entries: Vec<_> = raw.split('\0').filter(|e| !e.is_empty()).collect();
        if !entries.iter().all(|e| e.is_ascii()) {
            entries.sort_unstable_by(|a, b| a[1..].encode_utf16().cmp(b[1..].encode_utf16()));
        }
        for e in entries {
            if budget == 0 || remaining == 0 {
                break 'scan;
            }
            budget -= 1;
            let file = &e[1..];
            if e.starts_with('L')
                || file.starts_with('.')
                || matches!(
                    file,
                    "target"
                        | "node_modules"
                        | "vendor"
                        | "dist"
                        | "build"
                        | "fixtures"
                        | "fixture"
                        | "examples"
                        | "example"
                        | "benche"
                        | "benches"
                )
            {
                continue;
            }
            if file == "Cargo.toml" {
                manifests += 1;
                continue;
            }
            if file.ends_with(".rs") {
                let text = super::access(root, "read", &format!("{dir}{file}")).unwrap_or_default();
                if text.is_empty() {
                    limited = true;
                    continue;
                }
                let data = super::mask::mask(&text, remaining);
                let (length, code) = data.split_once(':').unwrap();
                // The reference handles a final file cut in the middle of a UTF-16 pair.
                if length == "raw" {
                    return String::new();
                }
                remaining -= length.parse::<usize>().unwrap();
                let (n, found) = signals(code);
                tests += n;
                assertions |= found;
            } else if e.starts_with('D')
                && !file.contains('.')
                && dir.matches('/').count() < 8
                && queue.len() < 1000
            {
                queue.push_back(format!("{dir}{file}/"));
            }
        }
    }
    format!(
        "{tests},{assertions},{manifests},{}",
        limited || budget == 0 || remaining == 0
    )
}
#[test]
fn markers() {
    assert_eq!(
        signals("#[tokio::test]\nfn a(){assert_eq!(1,1)}"),
        (1, true)
    );
    assert_eq!(
        signals("#[test_case]\n#[test]\nnot_assert!(true);"),
        (1, false)
    );
    assert_eq!(
        signals(" #[test(x)]\n#[test]\nprop_assert! [ok]"),
        (2, true)
    );
}
