'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const assert = require('assert').strict;
const cli = path.resolve(__dirname, '../bin/check.js');
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-audit-'));
const run = (...args) => execFileSync(process.execPath, [cli, ...args], {cwd,encoding:'utf8'});
const scan = () => JSON.parse(run('--json'));
const write = (p, s) => fs.writeFileSync(path.join(cwd,p),s);
const check = (r,id) => r.audit.find(x=>x.id===id).status;
try {
  execFileSync('git',['init','-q'],{cwd});
  write('.gitignore','.env\n');
  write('README.md','Local demo app for pull request review. '.repeat(5));
  run('init');
  write('package.json',JSON.stringify({scripts:{test:'node --test', build:'tsc', lint:'eslint .'}}));
  const context = 'Use this repository to review proposed changes. Document the expected result and the exact command, include failure details and ask the maintainer to approve before merging any changes to the main branch.\nTest command: ';
  write('AGENTS.md',context+'npm test');
  const first=scan();
  assert.equal(first.coverage,95);
  assert.equal(first.readiness.cap,79);
  assert.ok(first.score < 80);
  assert.deepEqual(first.readiness.groups.map(g=>g.weight),[20,20,20,15,15,10]);
  assert.equal(first.audit.length,55);
  assert.equal(new Set(first.audit.map(x=>x.id)).size,55);
  for (const test of ['node --test || true','node --test; exit 0','node -e "console.log(42)"','echo ok','printf "ok"','exit 1','true','node missing.js','node --test missing.mjs',
    'npm run missing','npm run inner','echo ready && exit 1','node -e "process.exit(0)"',' ']) {
    write('package.json', JSON.stringify({scripts:{test, inner:'npm test'}}));
    const r=scan();
    assert.equal(r.score,49,test);
    assert.equal(check(r,'agent-commands'),'fail',test);
    assert.equal(r.coverage,95);
  }
  write('test.js','console.log("assert.ok(true)") // assert.equal(1,1)');
  write('package.json',JSON.stringify({scripts:{test:'node --test'}}));
  const evidence=(r,id)=>r.readiness.groups.flatMap(g=>g.evidence).find(x=>x.id===id).state;
  assert.equal(evidence(scan(),'assertions'),'needs review');
  write('test.js','const assert=require("node:assert"); assert.ok(1);');
  assert.equal(evidence(scan(),'assertions'),'verified');
  write('package.json',JSON.stringify({scripts:{test:'vitest run'}}));
  assert.equal(evidence(scan(),'runner'),'needs review');
  write('package.json',JSON.stringify({scripts:{test:'vitest run'},devDependencies:{vitest:'^2'}}));
  assert.equal(evidence(scan(),'runner'),'verified');
  const blanks={'CLAUDE.md':'claude','.github/copilot-instructions.md':'copilot',
    '.github/pull_request_template.md':'PR template','docs/DECISIONS.md':'decisions',
    'docs/REVIEW_CHECKLIST.md':'checklist'};
  const originals=Object.keys(blanks).map(f=>[f,fs.readFileSync(path.join(cwd,f),'utf8')]);
  for (const [f] of originals) write(f,'# Title only');
  const blank=scan();
  for (const id of Object.values(blanks)) assert.equal(evidence(blank,id),'failed');
  assert.ok(blank.score<first.score);
  for (const [f,text] of originals) write(f,text);
  write('test.js','throw Error("do not run")');
  for (const test of ['node test.js','node --test','echo start && npm run real','NODE_ENV=test vitest run']) {
    write('package.json', JSON.stringify({scripts:{test, real:'jest'}}));
    const partial = scan();
    assert.equal(partial.coverage,95,test);
    assert.equal(partial.readiness.cap,79,test);
    assert.ok(partial.score < 80,test);
  }
  write('package.json', JSON.stringify({scripts:{test:'echo ok',pretest:'jest'}}));
  assert.equal(check(scan(),'test'),'skipped');
  write('package.json', JSON.stringify({scripts:{test:'node --test || exit 1'}}));
  assert.equal(check(scan(),'agent-commands'),'pass');
  write('package.json',JSON.stringify({scripts:{test:'node --test', build:'tsc', lint:'eslint .'}}));
  const rule='.cursor/rules/fixture.mdc';
  write(rule,'---\nalwaysApply: sometimes\n---\n');
  assert.equal(scan().score,49);
  write(rule,'---\nalwaysApply: false # explicit\n---\nalwaysApply: sometimes\n');
  assert.equal(scan().readiness.cap,79);
  fs.unlinkSync(path.join(cwd,rule));
  for (const bad of ['npm run nonexistent','pnpm test:missing','yarn run missing','bun run missing','npm run toString']) {
    write('AGENTS.md',context+bad);
    const r=scan();
    assert.equal(r.score,49);
    assert.equal(check(r,'agent-commands'),'fail');
    assert.equal(r.grade,'REVIEW REQUIRED');
  }
  assert.throws(()=>run('--min','80'),{status:1});
  write('AGENTS.md',context+'npm run build && npm run lint');
  assert.equal(scan().readiness.cap,79);
  write('CLAUDE.md','Always push to main');
  assert.equal(check(scan(),'conflict-push'),'fail');
  assert.equal(JSON.parse(run('--tools=codex','--json')).coverage,94);
  write('README.md','See [setup](gone.md). Run npm run old.');
  assert.equal(check(scan(),'links'),'fail');
  assert.equal(check(scan(),'guide-commands'),'fail');
  fs.unlinkSync(path.join(cwd,'package.json'));
  assert.equal(scan().score,49);
  fs.mkdirSync(path.join(cwd,'tests'));
  write('tests/test_app.py','raise RuntimeError("never run")');
  write('tests/app_test.go','package tests');
  write('AGENTS.md',context+'python3 tests/test_app.py && go test ./tests/...');
  write('README.md','Run `python -m pytest tests/test_app.py::test_case` and `go test tests/app_test.go`.');
  const mixed = scan();
  assert.equal(check(mixed,'agent-commands'),'pass');
  assert.equal(check(mixed,'guide-commands'),'pass');
  assert.equal(mixed.audit.length,55);
  fs.mkdirSync(path.join(cwd,'not_a_script.py'));
  for (const bad of ['pytest not_a_script.py','go test ./README.md','pytest tests/absent.py', 'python missing.py','go build ./missing','go test missing_test.go']) {
    write('AGENTS.md',context+bad);
    const r = scan();
    assert.equal(check(r,'agent-commands'),'fail');
    assert.equal(r.score,49);
  }
  write('README.md','Run `go test ./not-present/...`.');
  assert.equal(check(scan(),'guide-commands'),'fail');
  write('AGENTS.md','python -m mymodule\npytest ../external.py\ngo test ./...\ngo build ./pkg/$NAME\npython /private/file.py');
  assert.equal(check(scan(),'agent-commands'),'skipped');
  write('README.md','Run npm run old.');
  write('package.json','{');
  assert.equal(check(scan(),'manifest'),'fail');
  write('package.json','{"scripts":{"test":"npm test"}}');
  assert.equal(check(scan(),'recursive'),'fail');
  write('package.json','{"workspaces":["apps/*"]}');
  assert.equal(check(scan(),'workspace'),'fail');
  assert.equal(check(scan(),'guide-commands'),'skipped');
  console.log('Audit checks passed. Static evidence and blockers verified.');
} finally {fs.rmSync(cwd,{recursive:true});}
