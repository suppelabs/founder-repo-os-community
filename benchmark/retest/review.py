"""Recompute the anonymized comparison, standard library only."""
import hashlib, json, statistics, sys
from pathlib import Path
assert __debug__, 'Run without -O'
root=Path(__file__).parent
def read(n):
    return json.loads((root/n).read_text())
def verify(rows):
    for mode in ('direct','wrapper'):
        tools={'frc','prior','agnix','agentlint','check'}
        values={(t,p,i):ms for m,t,p,i,ms in rows if m==mode}
        assert set(values)=={(t,p,i) for t in tools for p in range(12) for i in range(3)}
        assert all(type(x) in (float,int) and 0<x<35000 for x in values.values())
        for t in sorted(tools):
            times=sorted(v for (k,_,_),v in values.items() if k==t)
            print(mode,t,'median / P95 (ms)',round(statistics.median(times),2),round(times[-2],2))
    assert len(rows)==360
def summary(sealed,sync):
    assert len({k for k,_,_ in sealed})==len(sealed) and len(sealed)>=40
    labels={k:b for k,b,_ in sealed}
    assert hashlib.sha256(json.dumps(labels,sort_keys=True).encode()).hexdigest()==(root/'labels.sha256').read_text().strip()
    assert sum(labels.values())*2==len(labels)
    print('Manifest classifications',sum(s==('pass' if b else 'fail') for _,b,s in sealed),'/',len(sealed))
    assert len(sync)==18
    for tool in ['frc','rulesync','ruler']:
        selected=[r for r in sync if r[0]==tool]
        assert len(selected)==6 and {x[1] for x in selected}==set(range(6))
        assert all(type(f)==bool for x in selected for f in x[2:])
        print(tool,'stable / local edit kept / backup',*[sum(x[i] for x in selected) for i in (2,3,4)])
if __name__=='__main__':
    verify(read('timings.json'))
    summary(read('sealed.json'),read('sync.json'))
