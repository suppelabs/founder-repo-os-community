'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const assert = require('assert').strict;
const cwd = fs.mkdtempSync(path.join(os.tmpdir(),'private-kit-'));
const run = (...args) => require('child_process').execFileSync(process.execPath,
  [path.resolve(__dirname,'../bin/check.js'),...args],{cwd,encoding:'utf8',stdio:'pipe'});
const plan = () => run('--plan').match(/--apply=[a-f0-9]{64}/)[0];
try {
  const first = plan();
  assert.deepEqual(fs.readdirSync(cwd),[]);
  fs.writeFileSync(path.join(cwd,'AGENTS.md'),'private-test-value');
  assert.throws(()=>run(first));
  assert.equal(fs.readdirSync(cwd).length,1);
  const second = plan();
  assert.throws(()=>run(second,'--tools=codex'));
  run(second);
  assert.throws(()=>run(second));
  assert.equal(fs.readFileSync(path.join(cwd,'AGENTS.md'),'utf8'),'private-test-value');
  assert.ok(fs.existsSync(path.join(cwd,'.github/pull_request_template.md')));
  const out = run('--share','--html=result.html','--badge=result.svg');
  assert.ok(out.startsWith('Founder Repo Check') && !out.includes(cwd) && !out.includes('private-test-value'));
  assert.ok(fs.readFileSync(path.join(cwd,'result.svg'),'utf8').includes('aria-label'));
  const page = fs.readFileSync(path.join(cwd,'result.html'),'utf8');
  assert.ok(page.includes('Next steps') && !page.includes('<script') && !page.includes(cwd));
  assert.throws(()=>run('--html=result.html'));
  assert.throws(()=>run('--apply='));
  assert.throws(()=>run('--plan','--share'));
  console.log('Plan, confirmation, existing files and private exports passed.');
} finally { fs.rmSync(cwd,{recursive:true,force:true}); }
