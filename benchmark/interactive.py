"""Full terminal output, including the final newline. No terminal rendering time."""
from pathlib import Path
import os,tempfile,subprocess as sp,statistics,json,sys,time,select
base=Path.cwd()
rows=[]
for item in json.load(open('projects.json')):
 repo=Path(sys.argv[1])/'data'/item['name'].replace('/','--')/'repo'
 with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
  d=Path(tmp)/'copy'
  sp.run(['cp','-cR',repo,d],check=True)
  sp.run(['git','init','-q'],cwd=d,check=True)
  args=[base/'isolated','node',base/'package/bin/check.js']
  expected=sp.check_output(args,cwd=d,timeout=30)
  start=time.perf_counter_ns()
  with sp.Popen(args+['--repeat','--apple-git'],cwd=d,stdin=sp.PIPE,stdout=sp.PIPE,stderr=sp.PIPE) as p:
   try:
    for trial in [-1,0,1,2]:
     if trial>=0:
      start=time.perf_counter_ns()
      p.stdin.write(b'\n');p.stdin.flush()
     data=bytearray()
     while len(data)<len(expected):
      assert select.select([p.stdout],[],[],20)[0]
      block=os.read(p.stdout.fileno(),len(expected)-len(data))
      assert block
      data.extend(block)
     ms=round((time.perf_counter_ns()-start)/1e6,3)
     assert data==expected
     rows.append(dict(project=item['name'],trial=trial,ms=ms))
    p.stdin.write(b'q\n');p.stdin.close()
    assert p.wait(timeout=10)==0 and p.stdout.read()==b''
   finally:
    if p.poll() is None:p.kill()
Path('interactive.json').write_text(json.dumps(rows,indent=2))
for startup in [True,False]:
 v=sorted(r['ms'] for r in rows if (r['trial']<0)==startup)
 print('startup' if startup else 'repeat',len(v),statistics.median(v),v[int(.95*len(v))],max(v),sum(x<50 for x in v))
