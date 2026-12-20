"""macOS startup control. Keep sandbox restrictions identical for both paths."""
from bench import *
import statistics
git=Path(sp.check_output(['xcrun','-f','git'],text=True).strip())
assert git.is_absolute() and git.name=='git' and git.is_file()
direct=['/usr/bin/env','PATH='+str(git.parent)+':/usr/local/bin:/usr/bin:/bin']
test=root/'tmp'
a=run(test,['git','--version']);b=run(test,[*direct,'git','--version'])
assert a.returncode==b.returncode==0 and a.stdout==b.stdout
print(a.stdout.decode().strip(),'cache warning:',b'cache file' in a.stderr)
rows=[]
for i,item in enumerate(json.load(open('projects.json'))):
 repo=Path(sys.argv[1])/'data'/item['name'].replace('/','--')/'repo'
 with tempfile.TemporaryDirectory(dir=root/'tmp') as tmp:
  d=Path(tmp)/'copy';sp.run(['cp','-cR',repo,d],check=True);init(d)
  for j in range(3):
   modes=['previous','standard','direct','previous-direct']
   start=(i+j)%4
   results={}
   for mode in modes[start:]+modes[:start]:
    version='previous' if mode.startswith('previous') else 'package'
    commands['frc']=(direct if mode.endswith('direct') else [])+['node',root/version/'bin/check.js','--json']
    r=scan(d,'frc')
    assert r['rc']==0 and r['result']['envStatus']!='unknown'
    if version in results:assert results[version]==r['result']
    results[version]=r['result']
    rows.append(dict(project=item['name'],mode=mode,trial=j,ms=r['ms']))
Path('startup.json').write_text(json.dumps(rows,indent=2))
for k in modes:
 v=sorted(r['ms'] for r in rows if r['mode']==k)
 print(k,statistics.median(v),v[34],sum(i<300 for i in v),max(v))
