"""Use previously unseen third party package script names, without executing any of them."""
from pathlib import Path
import hashlib, json, re, sys, tempfile, subprocess
def digest(b):return hashlib.sha256(b).hexdigest()
if sys.argv[1:2]==['freeze']:
 rows=[]
 for root in sys.argv[2:]:
  for p in sorted(Path(root).rglob('package.json')):
   if p.is_symlink() or p.stat().st_size>524288:continue
   try:data=json.loads(p.read_bytes())
   except (ValueError,UnicodeError):continue
   if not isinstance(data,dict) or not isinstance(data.get('scripts'),dict):continue
   keys=[s for s in data['scripts'] if re.fullmatch(r'[a-zA-Z][a-zA-Z0-9._:+/-]{0,62}',s) and s not in ('test','start','build','lint','typecheck','smoke')]
   if keys:
    h=digest(p.read_bytes())
    rows.append([h,sorted(keys,key=lambda k:digest((h+k).encode()))[0]])
 print(json.dumps(sorted(dict(rows).items())[:100]))
else:
 cases=json.loads(Path('frozen.json').read_text())
 assert len(cases)>=20
 rows=[]
 for h,key in cases:
  for exists in (True,False):
   with tempfile.TemporaryDirectory(dir='tmp') as tmp:
    d=Path(tmp).resolve()
    scripts={'test':'npm run '+key}
    if exists:scripts[key]='node --test'
    (d/'package.json').write_text(json.dumps({'name':'sample','scripts':scripts}))
    (d/'test.js').write_text('require("node:assert").ok(true);')
    r=json.loads(subprocess.check_output(['./isolated','./frc','--apple-git',d,'--json'],timeout=10))
    status=next(i['status'] for i in r['audit'] if i['id']=='test')
    rows.append([h,exists,status,status==('pass' if exists else 'fail')])
 Path('holdout-results.json').write_text(json.dumps(rows))
 print('names',len(set(k for _,k in cases)),'cases',len(rows),'correct',sum(row[-1] for row in rows))
 assert all(row[-1] for row in rows)
