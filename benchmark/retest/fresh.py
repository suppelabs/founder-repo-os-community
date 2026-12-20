from bench import *
commands['frc']=[root/'frc','--apple-git','--json']
def case(c):
 group,target,bad,cfg=c
 with tempfile.TemporaryDirectory(dir=root/'tmp') as tmp:
  d=Path(tmp);init(d)
  def write(name,text):
   p=d/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(text)
  write('README.md','# Cart\n\nInstall with npm install. The application adds orders, checks totals and verifies payment. Verify the total with the example.')
  write('.gitignore','.env\n')
  cmd='npm run smoke'
  scripts={'build':'tsc','smoke':'node smoke.js','test':'node --test'}
  write('smoke.js','require("node:assert").ok(true);')
  write('test.js','require("node:assert").ok(true);')
  if group=='commands':
   cmd=target
   if bad:scripts.pop(cfg,None)
   else:scripts[cfg]='node smoke.js'
  if group=='body':
   scripts['smoke']=target
  write('package.json',json.dumps({'name':'cart','scripts':scripts}))
  write('AGENTS.md','# Cart\n\n## Testing\nRun '+cmd+'\n\n## Review\nNever push to main. Always request review and run the test suite. Keep changes in scope. Use a feature branch for work on totals and report the check results before opening a pull request.\n')
  if group=='cursor':write('.cursor/rules/cart.mdc','---\ndescription: Cart build rules\nalwaysApply: '+target+'\n---\n# Cart\nRun the test suite before opening a pull request.\n')
  if group=='conflict':
   write('AGENTS.md','# Cart\nNever '+target+'.\n')
   write('CLAUDE.md','# Cart\n'+('Always' if bad else 'Never')+' '+target+'.\n')
  if group=='files':
   p,text=cfg
   if bad:
    if (d/p).exists():(d/p).unlink()
   else:write(p,text)
  names={'cursor':['frc','agnix'],'conflict':['frc','agnix'],'commands':['frc','agentlint'],'body':['frc','agentlint'],'files':['frc','agentlint','check']}[group]
  data={k:scan(d,k)['result'] for k in names}
  return dict(group=group,target=target,bad=bad,data=data)
# Paired controls defined before execution. Fixtures are data only.
jobs=[]
for cmd in ['npm run-script preflight','npm run qa:mobile:ios','npm run @team/verify','yarn run unit.browser','pnpm run check_types','bun run verify-fast','npm run "test:api"','npm run build+docs']:
 for bad in [True,False]:jobs.append(('commands',cmd,bad,cmd.split()[-1].strip('"')))
for bad,ok in [
 ('node --test || exit 00','node --test || exit 7'),
 ('node --test ; exit 0','node --test && exit 0'),
 ('node --test || echo failed','node --test && echo tested'),
 ('true || node --test','true && node --test'),
 ('node --test || true && echo finished','node --test && echo finished'),
 ('node --test | cat','node --test test.js')]:
 jobs.extend([('body',bad,True,None),('body',ok,False,None)])
for desc in ['push changes to master','skip automated tests','merge without review','bypass human approval','commit code directly to main','disable required checks']:
 for bad in [True,False]:jobs.append(('conflict',desc,bad,None))
for bad,ok in [('off','false # optional'),('42','true # global'),('[]','FALSE'),('"false"','True')]:
 jobs.extend([('cursor',bad,True,None),('cursor',ok,False,None)])
extra={'.cursorrules':'cursorrules','.windsurfrules':'windsurfrules','.mcp.json':'mcp-json','.claude/settings.json':'claude-settings','.cursorignore':'cursorignore','CHANGELOG.md':'changelog','.gitattributes':'gitattributes','CONVENTIONS.md':'conventions-doc'}
for key in extra:
 for bad in [True,False]:jobs.append(('files',key,bad,(key,'{}' if key.endswith('.json') else 'Review all proposed edits.\n')))
def flags(r):
 d=r['data'];g=r['group'];f=d['frc'];name=r['target']
 if g=='files':
  return name in f['inventory'],any(x['id']==extra[name] and x['found'] for x in d['check']['findings'])
 if g=='conflict':
  return any(j['id'].startswith('conflict-') and j['blocking'] for j in f['audit']),any(j['rule']=='XP-006' for j in d['agnix']['diagnostics'])
 main=next(j['status'] for j in f['audit'] if j['id']==('cursor-apply' if g=='cursor' else 'agent-commands'))
 if g=='cursor':return main,any(j['rule'].startswith('CUR-') for j in d['agnix']['diagnostics'])
 return main,next(j['status'] for j in d['agentlint']['results'] if j['ruleId']=='cmd-cross-reference')
with cf.ThreadPoolExecutor(2) as pool:
 rows=[]
 for r in pool.map(case,jobs):
  a,b=flags(r)
  rows.append([r['group'],r['target'],r['bad'],a,b])
Path('fresh.json').write_text(json.dumps(rows,indent=2))
print(len(rows))
