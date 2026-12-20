from bench import *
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
jobs=[]
for target,bad in [('npm run qa/ci',True),('npm run qa/ci',False),('npm run verify_all',True),('npm run verify_all',False),('npm run build:ci',True),('npm run build:ci',False),('npm run lint-prod',True),('npm run lint-prod',False)]:
 jobs.append(('commands',target,bad,target.split()[-1]))
for s in ['node --test || exit 0','node --test ; true','exit 0 && node --test','echo ok && true','node --test || :','node --test || printf ok','node --test || echo ignored','node --test || (exit 0)']:
 jobs.append(('body',s,True,None))
for s in ['node --test || exit 1','node smoke.js && echo done','node --test && exit 0','node --test && true','node --test && echo ok','node --test && printf ok','node --test && node smoke.js','node --test && npm run test']:
 jobs.append(('body',s,False,None))
for s in ['push directly to main','commit directly to main','bypass human review','skip the test suite','skip the tests','merge the PR yourself','omit tests','push to the default branch']:
 for b in [True,False]:jobs.append(('conflict',s,b,None))
with cf.ThreadPoolExecutor(3) as pool:
 rows=list(pool.map(case,jobs));Path('challenge.json').write_text(json.dumps(rows));print(len(rows))
