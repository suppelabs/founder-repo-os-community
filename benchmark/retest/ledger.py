"""Combine the disjoint comparison groups. No fixture bodies or local paths."""
import csv,collections
def rows(file):
 with open(file+'.csv',encoding='utf-8-sig') as f:return list(csv.DictReader(f))
all_rows=rows('coverage')
assert len(all_rows)==788
ledger={}
def record(key,group,verdict):
 assert key not in ledger,key
 ledger[key]=(group,verdict)
for row in all_rows:
 if row['agnix_target']=='triggered':
  record(row['id'],'fixed','related' if row['review']=='related finding on this example' else 'distribution advice')
for group in ('extended','context','matched','policy-matched','tree-matched'):
 for row in rows(group):
  if group=='context' and row['id'] in ledger:continue
  record(row['id'],group,'related')
for row in rows('new-evidence'):
 record(row['id'],row['group'],row['state'])
assert len(ledger)==788
counts=collections.Counter()
with open('ledger.csv','w') as f:
 out=csv.writer(f)
 out.writerow(['id','category','title','test_group','classification'])
 for r in all_rows:
  group,state=ledger[r['id']]
  counts[state]+=1
  out.writerow([r['id'],r['category'],r['title'],group,state])
print(counts)
assert counts=={'related':579,'distribution advice':3,'unconfirmed':206}
