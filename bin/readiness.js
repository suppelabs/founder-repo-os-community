'use strict';

// These are static signals. A matching assertion is never evidence of a passing run.
function testSignals({read, listDir, candidateFiles}, pkg, scriptStatus) {
  const script = pkg?.scripts?.test;
  const body = typeof script === 'string' && script.length<=4096 ? script.trim() : '';
  const runner = /^(?:\w+=[\w.-]+\s+)*(vitest|jest|mocha|ava|tap|playwright|cypress|tsx)\b/.exec(body)?.[1];
  const dep = runner === 'playwright' ? '@playwright/test' : runner;
  const declared = name => [pkg?.dependencies,pkg?.devDependencies].some(d =>
    typeof d?.[name] === 'string' && d[name].trim());
  const known = /^(?:node --test|node [\w./-]+\.[cm]?js)(?:\s|$)/.test(body) || runner;
  const direct = [...body.matchAll(/(?:^|&&)\s*node (?:--test )?([\w./-]+\.[cm]?[jt]s)(?=\s|$)/g)].map(m=>m[1]);
  const candidates = new Set(direct.filter(f=>!f.split('/').some(p=>p.startsWith('.') && p!=='.')));
  let budget = 1200;
  function walk(dir,depth) {
    for (const f of listDir(dir || '.').sort()) {
      if (--budget < 0) break;
      const name = dir ? dir+'/'+f : f;
      if (/^(?:\.|node_modules$|dist$|build$|coverage$|vendor$)/.test(f)) continue;
      if (/(?:^|[./_-])(?:test|spec)(?:[._-][^/]*)?\.[cm]?[jt]sx?$|(?:^|\/)(?:__tests__|tests?)\/.*\.[cm]?[jt]sx?$|(?:^|\/)test_\w+\.py$|_test\.(?:go|py)$/i.test(name))
        candidates.add(name);
      else if (depth && !f.includes('.') && budget>0) walk(name,depth-1);
    }
  }
  if (!direct.length || /node --test(?:$| &&)/.test(body)) {
    if(candidateFiles)for(const p of candidateFiles())candidates.add(p);
    else walk('',4);
  }
  const files = [...candidates].slice(0,100).filter(f => pkg ? /\.[cm]?[jt]sx?$/.test(f) : /\.(go|py)$/.test(f));
  const signals = files.some(f=>{
    if (/^node --test(?: |$)/.test(body) && !direct.length &&
        !/(?:^|\/)test\/|(?:^|\/)test\.[cm]?js$|(?:^|\/)test-.*\.[cm]?js$|[.-]test\.[cm]?js$/.test(f)) return false;
    const code = read(f).slice(0,65536).replace(/\/\*[\s\S]*?\*\/|^\s*(?:\/\/|#).*$/gm,'')
      .replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60[^\x60\n]*\x60/g,'VALUE').replace(/\/\/[^\n]*/g,'');
    return /\b(?:assert(?:\.\w+)?\s*\(|expect\s*\(.+?\)\s*\.|assert\s+\w|t\.(?:Fail|Fatal|Error)\w*\()/.test(code);
  });
  return [
    ['runner',pkg ? (scriptStatus==='fail'?'failed': scriptStatus==='pass' && known && !pkg.workspaces ?
      (runner && !declared(dep) && !declared(runner)?'needs review':'verified'):'not verified'):'not applicable',
    'Check the runner, its dependencies and the script in the relevant package.'],
    ['assertions',signals?'verified':files.length?'needs review':'not verified',
    'Confirm test discovery and assertions by running the suite in a trusted environment.']
  ];
}

function meaningful(text, files) {
  const clean = text.replace(/<!--[\s\S]*?-->/g,'').replace(/^---\r?\n[\s\S]*?\n---\s*/,'')
    .replace(/^\s*(?:#+\s.*|[-*]?\s*\[[ x]\]\s*|[-*_\s]+)$/gm,'').trim();
  if (/^@(?:\.\/)?(?:AGENTS|AI_AGENT_RULES)\.md$/.test(clean))
    return files.read(clean.slice(1)).trim().length>60;
  if (/<one sentence|<e\.g\.|<insert|\[your (?:project|stack|command)/i.test(clean)) return false;
  const words=new Set();
  for(const token of clean.toLowerCase().matchAll(/[\p{L}\d_]+/gu)){
    words.add(token[0]);
    if(words.size===6)return true;
  }
  return false;
}

module.exports = function readiness(files, {selected,audit,envStatus,rules,readme,prTemplate,decisions}) {
  const groups = [];
  const cargo=require('./cargo')(files);
  const ecosystems=require('./ecosystems').discover(files);
  const primary=cargo?'Rust':files.exists('go.mod')?'Go':
    ['pyproject.toml','setup.py','setup.cfg','requirements.txt'].some(files.exists)?'Python':
    files.exists('package.json')?'Node':'unknown';
  const stack=[...(primary==='unknown'?[]:[primary]),...ecosystems.languages.map(x=>x.language)].join(' + ') || 'unknown';
  const baseAdvice={
    Rust:cargo?.workspace?'Review Cargo.toml members and run cargo test --workspace in a trusted checkout.':'Check test targets in Cargo.toml and run cargo test in a trusted checkout.',
    Go:'Check go.mod and run go test ./... in a trusted checkout.',
    Python:'Check pyproject.toml or the contributor guide for the test runner and discovery paths.',
    Node:'Review package.json scripts.test and verify that the runner discovers assertions.',
    unknown:'Identify the project test runner manually. Unsupported formats are excluded from scoring.'
  }[primary];
  const recommendation=[...(primary==='unknown' && ecosystems.languages.length?[]:[baseAdvice]),...ecosystems.languages.map(x=>x.advice)].join(' ');
  const status = new Map(audit.map(x=>[x.id,x.status]));
  const present = id => selected.some(c=>c.id===id && c.ok);
  let pkg;
  try { pkg = JSON.parse(files.read('package.json')); } catch { /* manifest check reports invalid JSON */ }
  function group(label,weight,ids,extra=[]) {
    const evidence = extra.map(([id,state,advice])=>({id,state,advice}));
    for (const x of audit.filter(x=>ids.test(x.id))) {
      const required = /^(docs-|review-|ai-)/.test(x.id);
      const optional = x.status==='skipped' && !required;
      const unknown = optional && (Boolean(x.fix?.includes('workspace selector')) || (pkg && x.id==='test'));
      const state = x.status==='pass'?'verified':x.status==='fail' || required?'failed':
        unknown?'not verified':'not applicable';
      evidence.push({id:x.id,state,advice:x.fix || (state==='verified'?null:'Review '+x.label+'.')});
    }
    const relevant = evidence.filter(x=>['verified','failed'].includes(x.state));
    const passed=relevant.filter(x=>x.state==='verified').length;
    const [points,penalty]=files.groupScore ? files.groupScore(weight,passed,relevant.length) :
      relevant.length ? [+(weight*passed/relevant.length).toFixed(2),+(weight/relevant.length).toFixed(3)] : [0,0];
    for (const x of evidence) {
      x.deduction=x.state==='failed'?penalty:0;
      if (x.deduction && !x.advice) x.advice='Review '+x.id+'.';
    }
    groups.push({label,weight,applicable:relevant.length>0,points,evidence});
  }
  const signal = (id,ok,advice) => [id,ok?'verified':'failed',advice];
  function doc(id,path) {
    const paths = path && !files.matchesTarget(path) ? files.listDir(path).sort()
      .filter(f=>/\.md$/i.test(f)).slice(0,20).map(f=>path+'/'+f) : [path];
    return signal(id,paths.some(f=>f && meaningful(files.read(f),files)),'Add substantive instructions to '+id+'.');
  }
  const tests = testSignals(files,pkg,status.get('test'));
  if (cargo) {
    tests.push(['cargo manifest',cargo.pkg||cargo.workspace?'verified':'needs review',recommendation]);
    tests.push(['rust tests',cargo.tests?'verified':'not verified',recommendation]);
    if (!pkg) tests[1]=['assertions',cargo.assertions?'verified':'not verified',recommendation];
    else tests.push(['rust assertions',cargo.assertions?'verified':'not verified',recommendation]);
  } else if (primary==='unknown' && tests[1][1]==='not verified') tests[1][1]='not applicable';
  tests[1][2]=pkg?'Verify the runner and assertion coverage in your Node package.':recommendation;
  for (const item of ecosystems.languages) {
    tests.push([item.language+' tests',item.tests?'verified':'not verified',item.advice]);
    tests.push([item.language+' assertions',item.assertions?'verified':'not verified',item.advice]);
  }
  group('Tests and commands',20,/^(test|script-values|recursive|command-manager|agent-commands|guide-commands|scripts)$/,tests);
  const instructions = [signal('context',present('context'),'Describe your project and checks.')];
  for (const id of ['rules','claude','cursor','copilot']) {
    if (!selected.some(c=>c.id===id)) continue;
    const paths = rules.filter(f=>({rules:/AI_AGENT_RULES/,claude:/CLAUDE/,cursor:/cursor/,copilot:/copilot/})[id].test(f) && files.exists(f));
    if (!paths.length) continue;
    instructions.push(signal(id,paths.length && paths.every(f=>meaningful(files.read(f),files)),
      'Review missing, empty or placeholder '+id+' instructions.'));
  }
  group('AI instructions',20,/^(conflict-|cursor-apply|ai-(?!secret))/,instructions);
  group('Repository safety',20,/^(ai-secret|lock-conflict|lock-match|runtime-deps)$/,[
    signal('mainrule',present('mainrule'),'Document the default branch policy.'),
    ['env',envStatus==='ignored'?'verified':envStatus==='unknown'?'not verified':'failed','Review root .env protection.'],
    ...(present('envexample')||files.exists('.env')?[signal('sample',present('envexample'),'Document environment variables without values.')]:[])]);
  group('Documentation',15,/^(docs-|adr-|links$)/,[doc('README',readme),
    ...(decisions?[doc('decisions',decisions)]:[])]);
  const checklist = ['docs/REVIEW_CHECKLIST.md','REVIEW_CHECKLIST.md','.github/REVIEW_CHECKLIST.md'].find(files.exists);
  group('GitHub and review',15,/^review-/,[doc('PR template',prTemplate),...(checklist?[doc('checklist',checklist)]:[])]);
  group('Maintainability',10,/^(manifest|build|lint|types|node-version|manager|lock|entry|workspace|license|security|contribute|changes|owners)$/);
  const blocked = audit.some(x=>x.blocking) || envStatus==='tracked' || (envStatus==='unignored' && files.exists('.env'));
  const uncertain = groups.some(g=>g.evidence.some(x=>x.state==='not verified' || x.state==='needs review')) || tests.some(([,s])=>s==='failed') || !present('context') || envStatus!=='ignored';
  function referenceScore(){
    const weight=groups.reduce((sum,g)=>sum+(g.applicable?g.weight:0),0);
    const raw=Math.round(100*groups.reduce((sum,g)=>sum+g.points,0)/(weight||100));
    const cap=blocked?49:uncertain?79:100;
    return [weight,raw,cap,Math.min(raw,cap)];
  }
  const [applicableWeight,raw,cap,score]=files.gradeScore ? files.gradeScore(groups,blocked,uncertain) : referenceScore();
  const reasons=blocked?[...audit.filter(x=>x.blocking).map(x=>x.id),
    ...(envStatus==='tracked'||(envStatus==='unignored'&&files.exists('.env'))?['env']:[])]:
    uncertain?[...new Set([...groups.flatMap(g=>g.evidence.filter(x=>['needs review','not verified'].includes(x.state)).map(x=>x.id)),
      ...tests.filter(([,state])=>state==='failed').map(([id])=>id),...(!present('context')?['context']:[]),...(envStatus!=='ignored'?['env']:[])])]:[];
  const deductions=groups.flatMap(g=>g.evidence.filter(x=>x.deduction).map(x=>({
    group:g.label,id:x.id,points:+(100*x.deduction/applicableWeight).toFixed(2),advice:x.advice
  }))).sort((a,b)=>b.points-a.points);
  return {groups,stack,ecosystems,readme,cargo,recommendation,deductions,applicableWeight,raw,cap,reasons,score};
};
