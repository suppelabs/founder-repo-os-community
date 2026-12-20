"""Separate detection, controls and no-verdict rates for new synthetic cases."""
import json
from pathlib import Path
from collections import Counter
cases=json.loads(Path('additional.json').read_text())
assert len(cases)==72
for group in sorted({r[0] for r in cases}):
 for column in (3,4):
  stats=Counter()
  for row in cases:
   if row[0]!=group:continue
   value=row[column]
   if value in ('skip','skipped',None):
    stats['unknown']+=1
   elif value in (True,'fail','warn'):
    stats['detected' if row[2] else 'false_positive']+=1
   else:
    stats['miss' if row[2] else 'clean']+=1
  print(group,'frc' if column==3 else 'peer',dict(stats))
