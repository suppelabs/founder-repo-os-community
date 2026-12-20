import subprocess,csv,json,tempfile,shutil,concurrent.futures as cf
from pathlib import Path
base=Path.cwd()
root=base/'agnix-0.66.2/tests/fixtures'
assert __debug__ and root.is_dir() and not root.is_symlink()
assert not any(f.is_symlink() for f in root.rglob('*'))
pending={r['id'] for r in csv.DictReader(open('ledger.csv')) if r['classification']=='unconfirmed'}
def run(p):
 with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
  dest=Path(tmp)/'repo'
  shutil.copytree(p,dest)
  (dest/'.agnix.toml').write_text('severity = "Info"\n')
  rows=[]
  for tool,cmd,k in [('agnix',['--format','json','.'],'rule'),('frc',['--apple-git','--json'],'id')]:
   a=subprocess.run([base/'isolated',base/tool,*cmd],cwd=dest,capture_output=True,timeout=25)
   if a.returncode not in (0,1):raise RuntimeError((p,a.returncode))
   ds=json.loads(a.stdout)['diagnostics']
   rows.append(sorted(set(d[k] for d in ds)))
  return [str(p.relative_to(root)),*rows]
paths=sorted({p for p in root.rglob('*') if p.is_dir() and not any(k.startswith('.') for k in p.relative_to(root).parts) and len(p.relative_to(root).parts)<=3})
with cf.ThreadPoolExecutor(4) as pool:data=list(pool.map(run,paths))
json.dump(data,open('upstream.json','w'))
hits=pending.intersection(set().union(*(set(row[1]) for row in data)))
print(len(data),len(hits),sorted(hits))
