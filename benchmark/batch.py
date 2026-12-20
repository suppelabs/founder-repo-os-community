"""Time the entire batch including Git selection, startup, output and shutdown."""
from bench import *
import statistics
rows=[]
with tempfile.TemporaryDirectory(dir=root/'tmp') as tmp:
 repos=[]
 for item in json.load(open('projects.json')):
  repo=Path(sys.argv[1])/'data'/item['name'].replace('/','--')/'repo'
  d=Path(tmp)/str(len(repos))
  sp.run(['cp','-cR',repo,d],check=True)
  init(d);repos.append(d)
 for i in range(4):
  prior=None
  for apple in ([False,True] if i%2==0 else [True,False]):
   args=['node',root/'package/bin/batch.js']+(['--apple-git'] if apple else [])+repos
   start=time.monotonic()
   r=run(Path(tmp),args)
   elapsed=round(1000*(time.monotonic()-start))
   assert r.returncode==0,r.stderr[:200]
   reports=[json.loads(line) for line in r.stdout.splitlines()]
   assert len(reports)==12 and all(x['envStatus']!='unknown' for x in reports)
   if prior is not None:assert reports==prior
   prior=reports
   rows.append(dict(apple=apple,trial=i,total=elapsed,average=round(elapsed/12,1)))
Path('batch.json').write_text(json.dumps(rows,indent=2))
for flag in (False,True):print(flag,statistics.median(r['average'] for r in rows if r['apple']==flag))
