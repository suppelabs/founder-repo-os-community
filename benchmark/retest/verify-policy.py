"""Review distinct deltas without credit for unrelated warnings."""
import csv
if not __debug__:raise RuntimeError('Assertions required')
def rows(name):
    with open(name+'.csv',encoding='utf-8-sig') as file:return list(csv.DictReader(file))
def identity(r):return r['id'],r['path'],r['mode']
pending={r['id'] for r in rows('remaining')}
expected={'AS-017':'meta-folder','XP-SK-001':'meta-fork','KR-AG-017':'scope-kiro-header',
          'KR-AG-022':'scope-kiro-reserved','PI-MCP-006':'pi-mcp-argv','PI-MCP-007':'pi-mcp-timeout'}
for n,key in enumerate('root capability effect list field policies server empty skip broad glob order'.split(),1):
    if key!='skip':expected['KR-PM-%03d'%n]='kiro-policy-'+key
peer,ours=rows('policy-peer'),rows('policy-ours')
assert len(pending)==242 and len(peer)==160
assert list(map(identity,peer))==list(map(identity,ours))
visited=set()
seen={}
for a,b in zip(peer,ours):
    k=a['id']
    assert k in pending
    visited.add(k)
    if k not in a['delta'].split():continue
    assert expected[k] in b['delta'].split() and not b['reverse'],identity(a)
    seen.setdefault(k,(*identity(a),expected[k]))
assert set(seen)==set(expected)
with open('policy-matched.csv','w') as f:
    w=csv.writer(f)
    w.writerow(['id','path','mode','related_id'])
    w.writerows(seen.values())
with open('policy-remaining.csv','w') as f:
    w=csv.writer(f)
    w.writerow(['id','attempted_this_pass'])
    for k in sorted(pending-set(seen)):w.writerow([k,k in visited])
print(len(visited),'retested IDs,',len(seen),'matched,',len(pending-set(seen)),'unresolved')
