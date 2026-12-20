"""Freeze labels before implementing the candidate. Never extract or execute an archive."""
import hashlib, json, tarfile, re, sys, posixpath, urllib.parse
from pathlib import Path
out=[]
for project in sorted((Path(sys.argv[1])/'data').iterdir()):
 root=project/'repo'
 meta=json.loads((project/'meta.json').read_text())
 archive=project/'src.tgz'
 assert hashlib.sha256(archive.read_bytes()).hexdigest()==meta['archive']
 with tarfile.open(archive) as tf:
  names={m.name.partition('/')[2].rstrip('/') for m in tf}
 for file in sorted(root.rglob('*')):
  if file.suffix.lower() not in ('.md','.markdown') or file.is_symlink() or not file.is_file():continue
  name=file.relative_to(root).as_posix()
  if file.stat().st_size>524288 or any(k.lower() in ('fixtures','examples','test','tests','vendor') for k in file.parts):continue
  fence=None
  for i,line in enumerate(file.read_text(errors='replace').splitlines(),1):
   if line.lstrip().startswith(('~~~',chr(96)*3)):
    marker=line.lstrip()[:3]
    if not fence:fence=marker
    elif marker==fence:fence=None
    continue
   if fence or chr(96) in line or '<' in line or ']' not in line:continue
   for m in re.finditer(r'\[[^][]+\]\(([\w./%+~-]+)(?:[#?][^()\s]*)?\)',line):
    target=m[1]
    if target.startswith('/') or not re.fullmatch(r'[\w./+ ~-]+',urllib.parse.unquote(target)):continue
    dest=posixpath.normpath(posixpath.join(posixpath.dirname(name),urllib.parse.unquote(target)))
    if dest=='..' or dest.startswith('../') or dest=='.':continue
    present=dest in names
    if present!=(root/dest).exists():continue
    out.append([project.name,meta['sha'],name,i,target,present])
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=True))
