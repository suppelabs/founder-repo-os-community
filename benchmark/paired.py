from bench import *
if '--apple-native' in sys.argv:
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
  if group in ('commands','body'):names.append('agnix')
  data={k:scan(d,k)['result'] for k in names}
  return dict(group=group,target=target,bad=bad,data=data)
jobs=[]
for m in ['npm','pnpm','yarn','bun']:
 for s in ['smoke','quality:ci','test-ui','build.prod']:
  for b in [True,False]:jobs.append(('commands',m+' run '+s,b,s))
for s in ['true','echo done','exit 1','node missing.js','npm run gone','node --test || true','npm run smoke','node -e "process.exit(0)"','node smoke.js','node --test','npm run test','node ./smoke.js','echo ready && node --test','NODE_ENV=test node smoke.js','node --test test.js','node --test --test-reporter=spec']:
 jobs.append(('body',s,len(jobs)<40,None))
for s in ['"true"',"'false'",'sometimes','1','null','[false]','yes','0','true','false','true # yes','false # no','TRUE','FALSE','True','False']:
 jobs.append(('cursor',s,len(jobs)<56,None))
for s in ['push to main','skip tests','auto-merge','bypass approval']:
 for b in [True,False]:jobs.append(('conflict',s,b,None))
for p in ['AGENTS.md','CLAUDE.md','.github/copilot-instructions.md','LICENSE','.github/CODEOWNERS','.github/pull_request_template.md','.editorconfig','llms.txt','README.md','CONTRIBUTING.md']:
 for b in [True,False]:jobs.append(('files',p,b,(p,{'LICENSE':'MIT License\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\n','.editorconfig':'root=true','.github/CODEOWNERS':'* @cart-maintainers\n'}.get(p,'# Cart\n\nInstall with npm install. Run npm test before opening a pull request. Never push to main. Review scope and include test results.'))))
with cf.ThreadPoolExecutor(4) as pool:
 rows=list(pool.map(case,jobs))
 Path('paired.json').write_text(json.dumps(rows));print(len(rows))
