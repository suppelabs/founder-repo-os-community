"""Compare complete reports on local, untrusted snapshots under inherited isolation."""
import subprocess as sp, json,sys,tempfile
from pathlib import Path
base=Path.cwd()
rows=[]
for source in sorted((Path(sys.argv[1])/'data').glob('*/repo')):
 with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
  dest=Path(tmp)/'project'
  sp.run(['cp','-cR',source,dest],check=True)
  assert not (dest/'.git').exists() and not (dest/'.git').is_symlink()
  sp.run(['git','init','-q'],cwd=dest,check=True)
  def inspect(*cmd):
   return json.loads(sp.check_output([base/'isolated',*cmd,dest,'--json'],timeout=30))
  a=inspect('node',base/'bin/check.js')
  b=inspect(base/'frc','--apple-git')
  fields=sorted(k for k in set(a)|set(b) if a.get(k)!=b.get(k))
  assert a['envStatus']!='unknown'
  rows.append(dict(project=source.parent.name,fields=fields))
  if fields:print(rows[-1],flush=True)
  Path('parity.json').write_text(json.dumps(rows,indent=2))
print('reports',len(rows),'differ',sum(bool(r['fields']) for r in rows))
assert rows and not any(r['fields'] for r in rows)
