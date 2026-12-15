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
  write('package.json',JSON.stringify({scripts:{test:'node --test', build:'echo build', lint:'echo lint'}}));
  const context = 'Use this repository to review proposed changes. Document the expected result and the exact command, include failure details and ask the maintainer to approve before merging any changes to the main branch.\nTest command: ';
  write('AGENTS.md',context+'npm test');
  const first=scan();
  assert.equal(first.score,95);
  assert.equal(first.audit.length,53);
  assert.equal(new Set(first.audit.map(x=>x.id)).size,53);
  for (const bad of ['npm run nonexistent','pnpm test:missing','yarn run missing','bun run missing','npm run toString']) {
    write('AGENTS.md',context+bad);
    const r=scan();
    assert.equal(r.score,49);
    assert.equal(check(r,'agent-commands'),'fail');
    assert.equal(r.grade,'REVIEW REQUIRED');
  }
  assert.throws(()=>run('--min','80'),{status:1});
  write('AGENTS.md',context+'npm run build && npm run lint');
  assert.equal(scan().score,95);
  write('CLAUDE.md','Always push to main');
  assert.equal(check(scan(),'conflict-push'),'fail');
  assert.equal(JSON.parse(run('--tools=codex','--json')).score,94);
  write('README.md','See [setup](gone.md). Run npm run old.');
  assert.equal(check(scan(),'links'),'fail');
  assert.equal(check(scan(),'guide-commands'),'fail');
  fs.unlinkSync(path.join(cwd,'package.json'));
  assert.equal(scan().score,49);
  write('package.json','{');
  assert.equal(check(scan(),'manifest'),'fail');
  write('package.json','{"scripts":{"test":"npm test"}}');
  assert.equal(check(scan(),'recursive'),'fail');
  write('package.json','{"workspaces":["apps/*"]}');
  assert.equal(check(scan(),'workspace'),'fail');
  assert.equal(check(scan(),'guide-commands'),'skipped');
  console.log('Audit checks passed. Valid 95, missing 49.');
} finally {fs.rmSync(cwd,{recursive:true});}
