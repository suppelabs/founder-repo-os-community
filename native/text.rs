// JSONC masking preserves JS UTF-16 offsets, including non-BMP comments.
pub fn clean(text: &str) -> Option<String> {
    let mut out = String::with_capacity(text.len());
    let mut chars = text.chars().peekable();
    let mut quoted = false;
    while let Some(c) = chars.next() {
        if quoted && c == '\\' {
            out.push(c);
            out.push(chars.next()?);
            continue;
        }
        if c == '"' {
            quoted = !quoted;
        }
        if quoted || c != '/' || !matches!(chars.peek(), Some('/' | '*')) {
            out.push(c);
            continue;
        }
        let block = chars.next()? == '*';
        out.push_str("  ");
        loop {
            let Some(ch) = chars.next() else {
                if block {
                    return None;
                }
                break;
            };
            if ch == '\n' || ch == '\r' {
                out.push(ch);
                if !block {
                    break;
                }
            } else if block && ch == '*' && chars.peek() == Some(&'/') {
                chars.next();
                out.push_str("  ");
                break;
            } else {
                out.push(' ');
                if ch.len_utf16() == 2 {
                    out.push(' ')
                }
            }
        }
    }
    Some(out)
}
// Only decoded repository-relative paths. Never consult the host working directory.
pub fn resolve(file: &str, target: &str) -> Option<String> {
    if target.starts_with('/') || target.chars().any(|c| c < ' ' || matches!(c, '\\' | ':')) {
        return None;
    }
    let mut parts = Vec::new();
    let base = file.rsplit_once('/').map_or("", |p| p.0);
    for part in base.split('/').chain(target.split('/')) {
        match part {
            "" | "." => (),
            ".." => {
                parts.pop()?;
            }
            _ => parts.push(part),
        }
    }
    Some(if parts.is_empty() {
        ".".to_string()
    } else {
        parts.join("/")
    })
}
#[test]
fn masking() {
    let input = "/*🐦*/\r\n\"https://a/*\"//x";
    let out = clean(input).unwrap();
    assert_eq!(input.encode_utf16().count(), out.encode_utf16().count());
    assert_eq!(out, "      \r\n\"https://a/*\"   ");
    assert_eq!(clean("/*/"), None);
    assert_eq!(clean(r#""a\"//x""#).unwrap(), r#""a\"//x""#);
}
#[test]
fn paths() {
    let f = "docs/a.md";
    for bad in ["../../x", "/a", "C:/a", "a\\b", "a\0b"] {
        assert!(resolve(f, bad).is_none())
    }
    assert_eq!(resolve(f, "../README.md").unwrap(), "README.md");
    assert_eq!(resolve(f, "../").unwrap(), ".");
    assert_eq!(resolve(f, "./α//a").unwrap(), "docs/α/a");
}
