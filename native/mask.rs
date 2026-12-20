// Match the lexical masking in bin/cargo.js, including its non-nested
// comments and 1..8 hash raw strings. Leave incomplete tokens untouched.
fn end(s: &[u8]) -> Option<usize> {
    if s.starts_with(b"//") {
        return Some(s.iter().position(|&b| b == b'\n').unwrap_or(s.len()));
    }
    if s.starts_with(b"/*") {
        return s[2..].windows(2).position(|w| w == b"*/").map(|i| i + 4);
    }
    if s[0] == b'r' {
        let hashes = s[1..].iter().take(9).take_while(|&&b| b == b'#').count();
        if !(1..=8).contains(&hashes) || s.get(hashes + 1) != Some(&b'"') {
            return None;
        }
        let closing = &b"\"########"[..=hashes];
        return s[hashes + 2..]
            .windows(closing.len())
            .position(|w| w == closing)
            .map(|pos| pos + 2 * hashes + 3);
    }
    if s[0] != b'"' {
        return None;
    }
    let mut i = 1;
    while i < s.len() {
        match s[i] {
            b'"' => return Some(i + 1),
            b'\\' => {
                i += 1;
                if matches!(s.get(i), Some(b'\r' | b'\n'))
                    || s[i..].starts_with(&[226, 128, 168])
                    || s[i..].starts_with(&[226, 128, 169])
                {
                    return None;
                }
            }
            _ => (),
        }
        i += 1;
    }
    None
}

pub fn mask(text: &str, budget: usize) -> String {
    let len = text.encode_utf16().count();
    // Preserve the exact UTF-16 budget boundary via the reference path.
    if len > budget {
        return format!("raw:{text}");
    }
    let bytes = text.as_bytes();
    let mut out = format!("{len}:");
    let (mut start, mut i) = (0, 0);
    while i < bytes.len() {
        if matches!(bytes[i], b'/' | b'r' | b'"') {
            if let Some(size) = end(&bytes[i..]) {
                out.push_str(&text[start..i]);
                out.push(' ');
                i += size;
                start = i;
                continue;
            }
        }
        i += 1;
    }
    out.push_str(&text[start..]);
    out
}
#[test]
fn masking() {
    assert_eq!(mask("/*a*/b//z\n", 20), "10: b \n");
    assert_eq!(mask("r##\"hi\"##", 20), "9: ");
    assert_eq!(mask("\"a\\\"b\"🐦", 20), "8: 🐦");
    assert_eq!(mask("🐦", 1), "raw:🐦");
    assert_eq!(mask("/*x", 10), "3:/*x");
}
