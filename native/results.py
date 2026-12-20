"""Reduce paired synthetic findings to case-level signals. No composite ranking."""
import json, csv
from pathlib import Path
def load(name):return json.loads(Path(name+'.json').read_text())
items=load('paired')+load('challenge')
rows=[]
for row in items:
 g=row['group']
 d=row['data']
 f=d['frc']
 if g=='files':
  p=row['target']
  detected=p in f['inventory'] or any(j['id']=={'README.md':'readme','.github/pull_request_template.md':'pr'}.get(p) and j['ok'] for j in f['checks']) or any(j['id']=={'LICENSE':'license','.github/CODEOWNERS':'owners','CONTRIBUTING.md':'contribute'}.get(p) and j['status']=='pass' for j in f['audit'])
  flag=not detected
  labels={'AGENTS.md':'agents-md','CLAUDE.md':'claude-md','.github/copilot-instructions.md':'copilot-instructions','LICENSE':'license','.editorconfig':'editorconfig','llms.txt':'llms-txt','README.md':'readme','CONTRIBUTING.md':'contributing'}
  peer=not any(j['id']==labels.get(p) and j['found'] for j in d['check']['findings'])
  tool='check-ai'
 else:
  if g=='conflict':
   flag=any(j['id'].startswith('conflict-') and j['blocking'] for j in f['audit'])
  else:
   key='cursor-apply' if g=='cursor' else 'agent-commands'
   flag=next(j['status'] for j in f['audit'] if j['id']==key)=='fail'
  if g in ('commands','body'):
   tool='Agentlint'
   peer=next(j['status'] for j in d['agentlint']['results'] if j['ruleId']=='cmd-cross-reference') in ('warn','fail')
  elif g=='cursor':
   tool='agnix'
   peer=any(j['rule'].startswith('CUR-') for j in d['agnix']['diagnostics'])
  else:
   tool='agnix (coordination warning only)'
   peer=any(j['rule']=='XP-006' for j in d['agnix']['diagnostics'])
 rows.append(dict(group=g,case=row['target'],problem=row['bad'],scanner=flag,peer=tool,signal=peer))
with open('cases.csv','w',encoding='utf-8',newline='') as f:
 w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
for g in sorted(set(r['group'] for r in rows)):
 a=[r for r in rows if r['group']==g]
 print(g,len(a),a[0]['peer'],[(key,sum(r[key] and r['problem'] for r in a),sum(r[key] and not r['problem'] for r in a)) for key in ['scanner','signal']])
