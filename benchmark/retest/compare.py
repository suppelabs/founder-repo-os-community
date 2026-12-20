"""Run from a private benchmark copy with the original isolated wrapper."""
from bench import *
import statistics
commands['frc']=[root/'frc','--apple-git','--json']
commands['prior']=[root/'prior','--apple-git','--json']
direct='--direct' in sys.argv
policy=(root/'isolated').read_text().split(" -p '")[1].split("'")[0]
env=dict(HOME=str(root/'tmp'),TMPDIR=str(root/'tmp'),PATH='/usr/local/bin:/usr/bin:/bin',NO_COLOR='1',CI='true')
wrapper=['/usr/bin/sandbox-exec','-D','ROOT='+str(root),'-D','WORK='+str(root/'tmp'),'-p',policy]
rows=[]
for i,item in enumerate(json.load(open('projects.json'))):
 repo=Path(sys.argv[1])/'data'/item['name'].replace('/','--')/'repo'
 h=hashlib.sha256()
 for p in sorted(repo.rglob('*')):
  if p.is_file():
   assert not p.is_symlink()
   h.update(p.relative_to(repo).as_posix().encode()+b'\0'+hashlib.sha256(p.read_bytes()).digest())
 assert h.hexdigest()==item['tree']
 with tempfile.TemporaryDirectory(dir=root/'tmp') as tmp:
  d=Path(tmp)/'copy';sp.run(['cp','-cR',repo,d],check=True);init(d)
  order=list(commands)
  for j in range(3):
   reports={}
   shift=(i*3+j)%len(order)
   for k in order[shift:]+order[:shift]:
    start=time.monotonic_ns()
    proc=sp.run([*wrapper,*commands[k]],cwd=d,env=env,capture_output=True,timeout=35) if direct else run(d,commands[k])
    ms=(time.monotonic_ns()-start)/1e6
    report=json.loads(proc.stdout)
    assert {'frc':'audit','prior':'audit','agentlint':'results','check':'findings','agnix':'diagnostics'}[k] in report
    if k in ['frc','prior']:
     assert proc.returncode==0 and report['envStatus']!='unknown'
     reports[k]=report
    rows.append(dict(project=item['name'],tool=k,index=j,ms=ms,rc=proc.returncode))
   # Versions have different inventories and rule sets. Compare Git directly.
   # Full same-version parity is checked separately against the Node reference.
   assert reports['prior']['envStatus']==reports['frc']['envStatus'],item['name']
  print(item['name'],flush=True)
Path('direct-field.json' if direct else 'latency.json').write_text(json.dumps(rows,indent=1))
for k in commands:
 v=sorted(r['ms'] for r in rows if r['tool']==k)
 print(k,statistics.median(v),v[34],sum(i<50 for i in v),max(v))
