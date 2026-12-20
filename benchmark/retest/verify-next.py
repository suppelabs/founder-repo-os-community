"""One vote per previously unresolved ID, even when two file paths work."""
import csv
from collections import Counter
if not __debug__:raise RuntimeError('Assertions required')
def rows(name):
    with open(name+'.csv',encoding='utf-8-sig') as file:return list(csv.DictReader(file))
def key(row):return row['id'],row['path'],row['mode']
pending={r['id'] for r in rows('info') if not r['trigger_path']}
assert len(pending)==284
mapping={}
def register(prefix,kind,nums,checks):
    names=checks.split()
    assert len(names)==len(nums)
    for num,name in zip(nums,names):mapping[f'{prefix}-{num:03d}']=kind+'-'+name
register('CDX-PL','codex-plugin',[*range(3,17),18],'name identifier relative parent empty count length blank url relative hooks metadata skills relative display')
mapping['CDX-PL-002']='portable-plugin-homepage'
register('CDX-RL','codex-rule',[1,2],'reason shell')
register('CUR','cursor-cli',[25,39],'broad json')
register('GM','gemini-policy',[27],'matcher')
register('KR-PW','kiro-power',[9,10,11,12,13,15,16],'json schema name empty keywords description metadata')
register('KR-WF','kiro-workflow',[1,4,7],'duplicate prompt order')
register('OC-AG','scope-agent',[*range(1,10),11],'mode color temperature steps top_p color legacy flag flag visibility')
mapping['OC-DEP-006']='scope-agent-legacy'
peer,ours=rows('peer'),rows('ours')
assert list(map(key,peer))==list(map(key,ours)) and peer
seen={}
for a,b in zip(peer,ours):
    k=a['id']
    assert k in pending
    if k not in a['delta'].split():continue
    assert mapping[k] in b['delta'].split() and not b['reverse'],key(a)
    seen.setdefault(k,(*key(a),mapping[k]))
assert set(seen)==set(mapping)
with open('matched.csv','w') as f:
    out=csv.writer(f)
    out.writerow(['id','path','mode','related_id'])
    out.writerows(seen.values())
with open('remaining.csv','w') as f:
    out=csv.writer(f)
    out.writerow(['id','context_retested'])
    visited={r['id'] for r in peer}
    for k in sorted(pending-set(seen)):out.writerow([k,k in visited])
print(len(peer),'pairs',len(visited),'distinct attempted IDs',len(seen),'matches',Counter(r[2] for r in seen.values()))
