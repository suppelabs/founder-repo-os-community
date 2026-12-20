"""One row per disputed rule, no inference from unrelated warnings."""
import csv,json,collections
from pathlib import Path
def rows(f):
 with open(f+'.csv') as stream:return {r['id']:r for r in csv.DictReader(stream)}
f=rows('focused')
b=rows('baseline-final')
index=rows('ledger')
u=json.load(open('upstream.json'))
expected=dict(line.strip().split() for line in open('expected-signals.txt') if line.strip())
assert len(f)==len(b)==72 and set(f)==set(b)
assert len(u)==335
count=collections.Counter()
with open('cases.csv','w') as stream:
 out=csv.writer(stream)
 out.writerow(['id','category','title','agnix_fixture','paired','before','after','diagnostic','scope'])
 for k,r in sorted(index.items()):
  if r['classification']!='unconfirmed':continue
  paths=[p for p,a,c in u if k in a]
  assert paths or k in f,k
  if paths:count['fixture']+=1
  prev=now='';tag='';scope='Fixture only. No controlled match claimed.'
  if k in f:
   assert all(x[k]['bad']=='True' and x[k]['good']=='False' for x in [b,f]),k
   tag=expected.get(k,'')
   prev=bool(tag and tag in b[k]['ours'].split())
   now=bool(tag and tag in f[k]['ours'].split())
   assert now==bool(tag),k
   count['pairs']+=1;count['before']+=prev;count['after']+=now
   scope='Related signal on the changed input only.' if now else 'No specific matching diagnostic verified.'
  out.writerow([k,r['category'],r['title'],min(paths,key=lambda p:(len(p),p)) if paths else '',k in f,prev,now,tag,scope])
  count['total']+=1
assert count['total']==206
print(count)
