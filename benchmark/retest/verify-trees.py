"""Count only distinct paired deltas on reviewed reconstruction mappings."""
from trees import cases,pending,csv
def load(filename):
    with open(filename) as f:rows=list(csv.DictReader(f))
    assert list(cases)==[r['id'] for r in rows]
    return {r['id']:r['delta'].split() for r in rows}
peer=load('tree-peer.csv')
ours=load('tree-ours.csv')
related={
 'AGM-008':'singular','CDX-AG-008':'shadow','CDX-AG-009':'size','CDX-AG-010':'chain',
 'CC-AG-023':'agent','CC-MEM-018':'indirect','CC-MEM-019':'quoted','CC-MEM-002':'cycle',
 'CC-MEM-003':'depth','XP-004':'manager','XP-005':'tool','REF-002':'link',
 'CC-PL-024':'bin','CC-PL-021':'settings','AS-025':'copies','AS-022':'prompt',
 'AS-023':'unused','AS-012':'lines','AS-021':'long','OC-DEP-008':'legacy',
 'OC-SK-002':'overlap','OC-TOOL-001':'builtin','KR-PW-017':'power','KR-PW-018':'steering'
}
assert {k for k in peer if k in peer[k]}==set(related)
with open('tree-matched.csv','w') as f:
    out=csv.writer(f)
    out.writerow(['id','related_diagnostic','good_files','bad_files'])
    for k,v in related.items():
        assert 'tree-'+v in ours[k],k
        out.writerow([k,'tree-'+v,*[len(tree) for tree in cases[k]]])
with open('tree-remaining.csv','w') as f:
    out=csv.writer(f)
    out.writerow(['id','this_pass'])
    for k in sorted(pending-set(related)):
        out.writerow([k,'unconfirmed' if k in cases else 'not attempted'])
print(len(cases),'trees',len(related),'matched IDs',len(pending-set(related)),'unresolved')
