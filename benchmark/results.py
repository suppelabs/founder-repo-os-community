from bench import *
import statistics,collections,csv
def csvfile(name,rows):
 with open(name+'.csv','w',encoding='utf-8-sig') as file:
  w=csv.DictWriter(file,fieldnames=rows[0].keys(),delimiter=';');w.writeheader();w.writerows(rows)
rows=[]
for src in ['paired','challenge']:
 for row in json.load(open(src+'.json')):
  d=row['data'];f=d['frc'];g=row['group']
  if g=='files':continue
  key={'commands':'agent-commands','body':'agent-commands','cursor':'cursor-apply'}
  v=next(x['status'] for x in f['audit'] if x['id']==key[g]) if g!='conflict' else ('fail' if any(x['blocking'] and x['id'].startswith('conflict') for x in f['audit']) else 'pass')
  a=next(x['status'] for x in d['agentlint']['results'] if x['ruleId']=='cmd-cross-reference') if 'agentlint' in d else ''
  z=','.join(x['rule'] for x in d.get('agnix',{}).get('diagnostics',[]) if x['rule'].startswith('CUR-') or x['rule']=='XP-006')
  rows.append(dict(suite=src,group=g,input=row['target'],bad=row['bad'],frc=v,agentlint=a,agnix=z))
for g in ['commands','body','cursor','conflict']:
 for bad in [True,False]:
  rr=[x for x in rows if x['group']==g and x['bad']==bad];print(g,bad,len(rr),collections.Counter(x['frc'] for x in rr),collections.Counter(x['agentlint'] for x in rr))
  print([x['input'] for x in rr if x['frc']!=('fail' if bad else 'pass')])
csvfile('Cases',rows)
inventory=[]
for row in json.load(open('paired.json')):
 if row['group']!='files':continue
 f=row['data']['frc']
 name=row['target']
 fields={'AGENTS.md':'agents','CLAUDE.md':'claude','.github/copilot-instructions.md':'copilot','LICENSE':'license','.github/CODEOWNERS':'owners','.github/pull_request_template.md':'pr','README.md':'readme','CONTRIBUTING.md':'contribute'}
 fields2={'AGENTS.md':'agents-md','CLAUDE.md':'claude-md','.github/copilot-instructions.md':'copilot-instructions','LICENSE':'license','README.md':'readme','CONTRIBUTING.md':'contributing','.editorconfig':'editorconfig','llms.txt':'llms-txt'}
 found={x['id']:x['ok'] for x in f['checks']}
 found.update({x['id']:x['status']=='pass' for x in f['audit']})
 check={x['id']:x['found'] for x in row['data']['check']['findings']}
 inventory.append(dict(name=name,expected=not row['bad'],frc=found[fields[name]] if name in fields else name in f['inventory'],check=check.get(fields2.get(name),'n/a')))
csvfile('Inventory',inventory)
assert len(inventory)==20 and len(rows)==112
if any(x['frc']!=x['expected'] for x in inventory) or any(x['frc']!=('fail' if x['bad'] else 'pass') for x in rows):sys.exit(1)
