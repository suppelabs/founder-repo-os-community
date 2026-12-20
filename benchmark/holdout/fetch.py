"""Fetch only the 39 reference manifests. Refuse changed content."""
from pathlib import Path
import hashlib, json, subprocess, re
for repo, digest in json.loads(Path("freeze.json").read_text()):
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo) or not re.fullmatch("[0-9a-f]{64}", digest):
        raise ValueError("Invalid reference")
    dest = Path("hold") / digest
    if not dest.exists():
        data = subprocess.check_output(["curl", "-q", "--proto", "=https", "-fsS", "--max-time", "15",
            "--max-filesize", "450000", f"https://raw.githubusercontent.com/{repo}/HEAD/package.json"])
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f"{repo} has changed. Supply the matching snapshot and retry.")
        with dest.open("xb") as f:
            f.write(data)
    if hashlib.sha256(dest.read_bytes()).hexdigest() != digest:
        raise ValueError("Snapshot mismatch")
