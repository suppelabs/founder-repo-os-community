"""Time until full JSON delivery. Run in isolated macOS benchmark directory."""
from pathlib import Path
import tempfile,subprocess as sp,statistics,json,sys,time,hashlib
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
 # Keep the original policy and environment. Direct mode starts a fresh
 # sandbox per invocation without intermediate shell, dirname or env binaries.
 direct='--direct' in sys.argv
 mode='direct' if direct else 'inherited' if '--inherited' in sys.argv else 'cold'
 assert not (direct and '--inherited' in sys.argv)
 env=dict(HOME=str(base/'tmp'),TMPDIR=str(base/'tmp'),PATH='/usr/local/bin:/usr/bin:/bin',NO_COLOR='1',CI='true')
 policy=(base/'isolated').read_text().split(" -p '")[1].split("'")[0]
 wrapper=['/usr/bin/sandbox-exec','-D','ROOT='+str(base),'-D','WORK='+str(base/'tmp'),'-p',policy]
 def run(args):
  command=wrapper if direct else [base/'isolated']
  return sp.check_output([*command,*args],env=env if direct else None,cwd=tmp,timeout=30)
 if '--inherited' in sys.argv:
  rows=json.loads(sp.check_output([base/'isolated','node','driver.js',*repos]))
  repos=[]
 expected={}
 for trial in range(3):
  for i,d in enumerate(repos):
   modes=[('node',['node',base/'bin/check.js']),('native',[base/'frc','--apple-git'])]
   for label,cmd in modes[::(-1)**(trial+i)]:
    start=now()
    data=run([*cmd,d,'--json'])
    measure(label,start,i,trial)
    report=json.loads(data)
    other=expected.setdefault(i,report)
    assert report['envStatus']!='unknown'
    assert other==report,(i,[k for k in report if other.get(k)!=report[k]])
    print(i,label,rows[-1]['ms'],flush=True)
for label in ['node','native']:
 a=sorted(r['ms'] for r in rows if r['mode']==label)
 print(label,len(a),statistics.median(a),a[-2],max(a),sum(t<50 for t in a))
Path(mode+'.json').write_text(json.dumps(rows,indent=2))
