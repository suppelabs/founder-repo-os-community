"""Time until full JSON delivery. Run in isolated macOS benchmark directory."""
from pathlib import Path
import tempfile,subprocess as sp,statistics,json,sys,time,hashlib,select
base=Path.cwd()
rows=[]
def now():return time.perf_counter_ns()
def measure(label,start,index,trial):
 rows.append(dict(mode=label,project=index,trial=trial,ms=round((now()-start)/1e6,3)))
with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
 repos=[]
 for i,item in enumerate(json.load(open('projects.json'))):
  repo=Path(sys.argv[1])/'data'/item['name'].replace('/','--')/'repo'
  h=hashlib.sha256()
  for p in sorted(repo.rglob('*')):
   if p.is_file():
    assert not p.is_symlink()
    h.update(p.relative_to(repo).as_posix().encode()+b'\0'+hashlib.sha256(p.read_bytes()).digest())
  assert h.hexdigest()==item['tree']
  d=Path(tmp)/str(i)
  sp.run(['cp','-cR',repo,d],check=True)
  sp.run(['git','init','-q'],cwd=d,check=True)
  repos.append(d)
 def run(args):return sp.check_output([base/'isolated',*args],cwd=tmp,timeout=30)
 current=base/'package/bin/check.js'
 previous=base/'previous/bin/check.js'
 expected={}
 for trial in range(3):
  for i,d in enumerate(repos):
   for label,script in ([('old',previous),('new',current)][::(-1)**(trial+i)]):
    start=now()
    data=run(['node',script,d,'--json'])
    measure(label,start,i,trial)
    report=json.loads(data)
    assert report['envStatus']!='unknown' and expected.setdefault(i,report)==report,(i,label)
 for mode,extra in [('stream',[]),('apple',['--apple-git'])]:
  start=now()
  with sp.Popen([base/'isolated','node',current,'--stream',*extra],cwd=tmp,stdin=sp.PIPE,stdout=sp.PIPE) as p:
   try:
    for trial in [-1,0,1,2]:
     for i,d in enumerate(repos):
      if trial<0 and i:break
      if trial>=0:start=now()
      p.stdin.write((json.dumps(str(d))+'\n').encode());p.stdin.flush()
      assert select.select([p.stdout],[],[],30)[0]
      line=p.stdout.readline()
      measure(mode if trial>=0 else mode+'-startup',start,i,trial)
      assert json.loads(line)==expected[i]
    p.stdin.close()
    assert p.wait(timeout=10)==0
   finally:
    if p.poll() is None:p.kill()
Path('response.json').write_text(json.dumps(rows,indent=2))
for k in sorted({r['mode'] for r in rows}):
 v=sorted(r['ms'] for r in rows if r['mode']==k)
 print(k,len(v),statistics.median(v),v[int(.95*len(v))],max(v),sum(x<50 for x in v))
