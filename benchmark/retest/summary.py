import json,csv,statistics
from pathlib import Path
def load(name):return json.loads(Path(name+'.json').read_text())
for name in ['latency','direct-field']:
 a=load(name)
 assert len(a)==180
 for tool in ['frc','agnix','agentlint','check','prior']:
  t=sorted(r['ms'] for r in a if r['tool']==tool)
  assert len(t)==36
  print(name,tool,round(statistics.median(t),2),round(t[-2],2),round(t[-1],2),sum(x<50 for x in t))
 wins=[]
 for p in set(x['project'] for x in a):
  m=lambda k:statistics.median(x['ms'] for x in a if x['project']==p and x['tool']==k)
  if m('frc')<m('agnix'):wins.append(p)
 print('Faster than agnix',len(wins),sorted(wins))
f=load('fresh')
assert len(f)==64
with open('new-cases.csv','w',newline='') as h:
 w=csv.writer(h);w.writerow(['group','case','problem','frc','peer']);w.writerows(f)
for g in ['commands','body','conflict','cursor','files']:
 r=[x for x in f if x[0]==g]
 print(g)
 for col in [3,4]:
  if g=='files':
   print('distinct pairs',sum(not a[col] and b[col] for a,b in zip(r[::2],r[1::2])))
  else:
   signal=lambda x:x[col] in ['fail','warn',True]
   print('true positive, false positive, no verdict',sum(x[2] and signal(x) for x in r),sum(not x[2] and signal(x) for x in r),sum(x[col] in ['skip','skipped'] for x in r))
 print([x[1] for x in r if ((not x[2] and not x[3]) if g=='files' else (x[2] and x[3] not in ['fail',True]))])
