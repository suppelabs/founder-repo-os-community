// Portable rule host for systems without Apple's JavaScriptCore framework.
// Pipe only the compiled-in bundle as source. All inputs are framed data.
use std::{
    io::{self, Read, Write},
    process::{Command, Stdio},
};
fn send(w: &mut impl Write, s: &str) -> io::Result<()> {
    let n = u32::try_from(s.len()).map_err(|_| io::ErrorKind::InvalidData)?;
    w.write_all(&n.to_le_bytes())?;
    w.write_all(s.as_bytes())?;
    w.flush()
}
fn receive(r: &mut impl Read) -> io::Result<String> {
    let mut h = [0; 4];
    r.read_exact(&mut h)?;
    let size = u32::from_le_bytes(h) as usize;
    if size > 64 * 1024 * 1024 {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let mut bytes = vec![0; size];
    r.read_exact(&mut bytes)?;
    String::from_utf8(bytes).map_err(|_| io::ErrorKind::InvalidData.into())
}
fn serve(code: &str, r: &mut impl Read, w: &mut impl Write) -> io::Result<String> {
    send(w, code)?;
    loop {
        let op = receive(r)?;
        let arg = receive(r)?;
        if op == "result" {
            return Ok(arg);
        }
        send(w, &super::request(&op, &arg))?
    }
}
pub fn evaluate(code: &str) -> Result<String, String> {
    let mut child = Command::new(env!("FRC_NODE"))
        .args(["-e", include_str!("host.js")])
        .env_remove("NODE_OPTIONS")
        .env_remove("NODE_PATH")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    let result = serve(
        code,
        &mut child.stdout.take().unwrap(),
        &mut child.stdin.take().unwrap(),
    );
    if result.is_err() {
        let _ = child.kill();
    }
    let status = child.wait().map_err(|e| e.to_string())?;
    if !status.success() {
        return Err("Rule host failed".into());
    }
    result.map_err(|e| e.to_string())
}
