"""One fixed diagnostic per disputed case. Reject missing controls and duplicate votes."""
import json,csv,collections
def mapping(name):
 rows=[line.split() for line in open(name) if line.strip()]
 assert len(rows)==len(dict(rows))
 return dict(rows)
cases=list(csv.DictReader(open('cases.csv')))
tags=mapping('expected-signals.txt')
extra=mapping('paired-map.txt')
assert not tags.keys() & extra.keys()
tags.update({k:'integration-'+v for k,v in extra.items()})
pairs=list(csv.DictReader(open('focused.csv')))
other=json.load(open('delta.json'))
assert __debug__ and len(pairs)==72 and len(other)==134
out={}
def vote(k,mode,peer,own):
 assert k not in out
 out[k]=(mode,tags[k],peer,own)
for r in pairs:
 k=r['id']
 vote(k,'focused',k in r['peer'].split() and r['bad']=='True' and r['good']=='False',tags[k] in r['ours'].split())
for k,mode,yes,no,added,removed in other:
 vote(k,mode,yes and not no,tags[k] in added)
assert len(out)==len(cases)==206 and set(out)==set(tags)=={c['id'] for c in cases}
with open('results.csv','w') as stream:
 w=csv.writer(stream)
 w.writerow(['rule','category','description','control','diagnostic','agnix_pair','founder_pair'])
 for c in cases:w.writerow([c['id'],c['category'],c['title'],*out[c['id']]])
failed=[k for k,v in out.items() if not all(v[2:])]
print('Cases:',len(out),'failed:',failed,collections.Counter(v[0] for v in out.values()))
assert not failed
