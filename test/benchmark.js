'use strict';
// Each pair changes one intended property. Exercise production readers and scoring
// on disk. Git env state and discovery metadata are fixed inputs, not benchmarked.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const digest=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const rows=[],unique=new Set();
const base=fs.mkdtempSync(path.join(os.tmpdir(),'frc-evidence-'));
const tools=['codex','claude','copilot','cursor'];
const rules=['AGENTS.md','AI_AGENT_RULES.md','CLAUDE.md','.github/copilot-instructions.md','.cursor/rules/guardrails.mdc'];
const prTemplate='.github/pull_request_template.md',decisions='docs/DECISIONS.md';
const profiles=[
  ['npm','package-lock.json','test/cart.test.js'],['pnpm','pnpm-lock.yaml','tests/login.spec.ts'],
  ['yarn','yarn.lock','src/math.test.mjs'],['bun','bun.lock','__tests__/api.js'],
  ['npm','npm-shrinkwrap.json','test.js'],['bun','bun.lockb','tests/queue.test.ts'],
  ['npm','package-lock.json','lib/helpers.test.cjs'],['yarn','yarn.lock','spec/user.spec.js'],
  ['pnpm','pnpm-lock.yaml','packages/core/test/render.js'],['npm','package-lock.json','test/integration/storage.test.js']
];
// Healthy controls for the named script check establish static plausibility only.
const gaps=['echo ok','node --test || true','node --test; exit 0','node missing.cjs',
  'npm run missing','npm test','exit 1','node -e "console.log(42)"','printf "ok"','true'];
const instructions=['push to main','auto-merge','skip tests','bypass human approval'];
const docs=['install','verify','config','limits','license','support','title','example'];
const content=['Install from the local checkout.','Verify the output with npm test','Configuration lives in package.json.',
  'Unsupported platforms may need manual setup.','License is MIT.','Report issues with a reproduction.',
  '# Local utility','~~~sh\nnpm test\n~~~'.replaceAll('~',String.fromCharCode(96))];
const asks=['Test evidence','Why change this','Risk assessment','Scope of changes'];
const empty=['','# Only a title','<!-- Explain your reasoning here -->','TODO','- [ ]','---\n---','TBD','<insert project details here>','\n \n','## Status\n## Consequences'];
function fixture(group,i,j,bad) {
  const [pm,lock,file]=profiles[i];
  const pkg={scripts:{test:'node --test',lint:'eslint .',build:'tsc'},packageManager:pm+'@1.2.3',
    engines:{node:'>=18'},dependencies:{example:'1.0.0'},bin:'main.js'};
  const f={[lock]:'{}',[file]:'assert.equal(sum(1,2),3)','main.js':'module.exports = {};',
    [decisions]:'Accepted. The tradeoff is increased memory for faster reads.',
    'docs/REVIEW_CHECKLIST.md':'Review tests and check scope before merging.',
    [prTemplate]:asks.join('\n'),'README.md':content.join('\n')};
  rules.forEach(p=>{f[p]='Review this change on a feature branch and run npm test.\n';});
  let id;
  if (group==='commands') {
    id='test';
    pkg.scripts.test=bad?gaps[j]:['node --test','node --test --test-reporter=spec','node --test --test-concurrency=2',
      'node main.js','npm run unit','node --test --test-reporter=tap','node --test --test-only',
      'node --test --test-reporter=dot','echo start && node --test','true && node --test'][j];
    pkg.scripts.unit='node --test';
  }
  if (group==='instructions') {
    const k=(i+j)%4,verb=instructions[k];
    id='conflict-'+['push','merge','tests','approval'][k];
    const a=j%5,b=(a+1+Math.floor(j/5))%5;
    f[rules[a]]+='Never '+verb+'.';
    f[rules[b]]+=(bad?'Always ':'Do not ')+verb+'.';
  }
  if (group==='documentation') {
    if (j<8) {
      id='docs-'+docs[j];
      f['README.md']=content.map((s,k)=>k===j?(bad?'':s+' (local guide)'):s).join('\n');
    } else if (j===8) {
      id='links';f['README.md']+='\n[Entry]('+(bad?'absent':'main')+'.js)';
    } else {
      id='decisions';f[decisions]=bad?empty[i]:'Accepted. Alternatives include moving the cache to a separate process.';
    }
  }
  if (group==='configuration') {
    id=['manifest','scripts','node-version','manager','lock','lock-conflict','lock-match','runtime-deps','entry','cursor-apply'][j];
    switch(j) {
      case 0: pkg.name='demo';break;
      case 1: pkg.scripts=bad?[]:{...pkg.scripts,check:'node --test'};break;
      case 2: pkg.engines=bad?{}:{node:'>=20'};break;
      case 3: pkg.packageManager=pm+(bad?'':'@2.0.0');break;
      case 4: if(bad) delete f[lock]; else f[lock]='{"name":"example"}';break;
      case 5: if(bad) f[pm==='npm'?'yarn.lock':'package-lock.json']='';else f[lock]='';break;
      case 6: pkg.packageManager=(bad?(pm==='npm'?'yarn':'npm'):pm)+'@3.0.0';break;
      case 7: pkg.dependencies.example=bad?'latest':'^1.0.0';break;
      case 8: pkg.bin={demo:bad?'missing.js':'main.js'};break;
      case 9: f[rules[4]]='---\nalwaysApply: '+(bad?'sometimes':'true')+'\n---\n'+f[rules[4]];break;
    }
  }
  if (group==='review') {
    if(j<4) {
      id='review-'+['test','why','risk','scope'][j];
      f[prTemplate]=asks.map((s,k)=>k===j?(bad?'':s+' required'):s).join('\n');
    } else {
      const [key,name,valid]=[
        ['checklist','docs/REVIEW_CHECKLIST.md','Inspect the final diff and verify expected outputs.'],
        ['PR template',prTemplate,'Explain why and document scope, test results and risk.'],
        ['ai-secret',rules[0],'Never expose secrets.'],['ai-approval',rules[1],'Ask before changing infrastructure.'],
        ['ai-scope',rules[2],'Preserve changes outside the scope.'],['ai-deps',rules[3],'Review dependency changes.']
      ][j-4];
      id=key; f[name]=(j>5?f[name]:'')+(bad?(j>5?'Refer to the local policy for '+key.slice(3,5):empty[i]):valid);
    }
  }
  f['package.json']=JSON.stringify(pkg)+(bad && id==='manifest'?',':'');
  return {f,id};
}

function inspect(group,i,j,bad) {
  const {f,id}=fixture(group,i,j,bad);
  const fingerprint=digest(JSON.stringify(Object.entries(f).sort()));
  assert(!unique.has(fingerprint),group+' duplicate '+i+' '+j+' '+bad);
  unique.add(fingerprint);
  const dir=path.join(base,String(rows.length));
  for (const [file,value] of Object.entries(f)) {
    const target=path.join(dir,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,value);
  }
  const files=require('../bin/files')(dir);
  const context={...files,rules,readme:'README.md',decisions,tools,prTemplate};
  const audit=require('../bin/audit')(context);
  const r=require('../bin/readiness')(files,{...context,audit,envStatus:'ignored',
    selected:['rules','claude','copilot','cursor'].map(id=>({id,ok:true}))});
  const state=r.groups.flatMap(g=>g.evidence).find(x=>x.id===id)?.state;
  rows.push({group,profile:i,variation:j,id,bad,state,score:r.score,fingerprint,
    correct:state===(bad?'failed':'verified')});
  fs.rmSync(dir,{recursive:true});
}
try {
  for(const g of ['commands','instructions','documentation','configuration','review'])
    for(let i=0;i<10;i++) for(let j=0;j<10;j++) for(const bad of [true,false]) inspect(g,i,j,bad);
  assert.equal(unique.size,1000);
  const missed=rows.filter(r=>r.bad && !r.correct).length;
  const rejected=rows.filter(r=>!r.bad && !r.correct).length;
  const summary={cases:rows.length,missed,rejected,digest:digest(JSON.stringify(rows))};
  console.log(JSON.stringify(process.argv.includes('--json')?{summary,rows}:summary));
  if(missed || rejected) process.exitCode=1;
} finally {fs.rmSync(base,{recursive:true,force:true});}
