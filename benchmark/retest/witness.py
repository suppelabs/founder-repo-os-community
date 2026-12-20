import subprocess,csv,json,tempfile,shutil,concurrent.futures as cf
from pathlib import Path
base=Path.cwd()
root=base/'agnix-0.66.2/tests/fixtures'
assert __debug__ and root.is_dir() and not root.is_symlink() and not any(p.is_symlink() for p in root.rglob('*'))
src={r['id']:r['agnix_fixture'] for r in csv.DictReader(open('cases.csv')) if r['paired']=='False'}
def scan(dest,tool='agnix'):
 args=['--format','json','.'] if tool=='agnix' else ['--apple-git','--json']
 a=subprocess.run([base/'isolated',base/tool,*args],cwd=dest,capture_output=True,timeout=25)
 if a.returncode not in (0,1):raise RuntimeError((dest,a.returncode))
 return json.loads(a.stdout)['diagnostics']
def copy(g,tmp):
 d=Path(tmp)/'repo'
 source=(root/g).resolve()
 assert source.is_relative_to(root.resolve()) and not d.exists()
 shutil.copytree(source,d)
 (d/'.agnix.toml').write_text('severity = "Info"\n')
 return d
def get(g):
 with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
  dest=copy(g,tmp)
  return [(r['rule'],r['file'],r['line']) for r in scan(dest) if src.get(r['rule'])==g]
if __name__=='__main__':
 with cf.ThreadPoolExecutor(4) as pool:
  rows=[r for group in pool.map(get,sorted(set(src.values()))) for r in group]
 json.dump(rows,open('witness.json','w'))
 for k in sorted(src):
  names=sorted({p for i,p,l in rows if i==k})
  print(k,len(names),names[0])
