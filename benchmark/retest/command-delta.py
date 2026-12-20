"""Summarize only the pre-existing command tasks. Fail closed on new peer diagnostics."""
import csv,json
from collections import Counter
from pathlib import Path
assert __debug__
pairs=json.loads(Path('paired.json').read_text())
rows=[]
for r in pairs:
    if r['group'] not in ('commands','body'):continue
    data=r['data']
    # Confirm the complete set of peer diagnostics remains unrelated to command validity.
    ids=sorted(d['rule'] for d in data['agnix']['diagnostics'])
    if ids!=['AGM-004','VER-001']:
        raise ValueError('Review changed peer signals manually before scoring.')
    ours=next(j['status'] for j in data['frc']['audit'] if j['id']=='agent-commands')
    assert ours in ('pass','fail')
    rows.append(dict(group=r['group'],case=r['target'],problem=r['bad'],frc=ours=='fail',
                     agnix=False,agnix_ids=' '.join(ids)))
assert Counter((x['group'],x['problem']) for x in rows)=={('commands',True):16,('commands',False):16,('body',True):8,('body',False):8}
with open('command-delta.csv','w',newline='') as f:
    out=csv.DictWriter(f,fieldnames=rows[0]);out.writeheader();out.writerows(rows)
catalog=list(csv.DictReader(open('coverage.csv',encoding='utf-8-sig')))
base=sum(x['review']=='related finding on this example' for x in catalog)
peer=sum(x['agnix_target']=='triggered' for x in catalog)
assert (base,peer)==(355,358)
for tool in ('frc','agnix'):
    print(tool,'hits',sum(r['problem'] and r[tool] for r in rows),'controls flagged',sum(not r['problem'] and r[tool] for r in rows))
assert all(r['frc']==r['problem'] for r in rows)
print('catalog only',base,peer)
print('plus each command case',base+24,peer)
print('collapse 16 missing script variants into one',base+9,peer)
print('collapse both supplemental groups into two',base+2,peer)
