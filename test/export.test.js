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
  for (const id of ['tasks','areas','audit']) {
    assert.ok(page.includes('for="'+id+'"') && page.includes('id="'+id+'"'));
  }
  assert.ok(page.includes('START HERE') && page.includes('Score breakdown'));
  assert.doesNotMatch(page,/<(?:script|iframe|img|link)\b/i);
  assert.throws(()=>run('--html=result.html'));
  assert.throws(()=>run('--apply='));
  assert.throws(()=>run('--plan','--share'));
  const card = path.join(cwd,'card.svg');
  const badge = path.join(cwd,'founder-repo-check.svg');
  const totals = run('--share','--card','card.svg','--refresh-badge');
  const image = fs.readFileSync(card,'utf8');
  assert.match(image, /width="1200" height="630"/);
  assert.match(image, /No security certification/);
  assert.ok(!image.includes(cwd) && !image.includes('private-test-value'));
  assert.doesNotMatch(image, /AGENTS|<script|href=|<image|<foreignObject|url\(/i);
  const old = fs.readFileSync(badge,'utf8');
  const score = totals.match(/\d+\/100/)[0];
  assert.ok(old.includes(score) && image.includes(score));
  assert.throws(()=>run('--card=card.svg'));
  assert.throws(()=>run('--card'));
  assert.throws(()=>run('--card=card.html'));
  assert.throws(()=>run('--plan','--refresh-badge'));
  assert.throws(()=>run('init','--card=bad.svg'));
  assert.throws(()=>run('--refresh-badge','--refresh-badge'));
  run('--refresh-badge');
  assert.equal(fs.readFileSync(badge,'utf8'), old);
  fs.rmSync(path.join(cwd,'CLAUDE.md'));
  run('--refresh-badge');
  assert.equal(fs.readFileSync(badge,'utf8'), old, 'An unused optional tool is neutral');
  fs.writeFileSync(path.join(cwd,'CLAUDE.md'),'# Placeholder');
  const next = run('--share','--refresh-badge');
  const updated = fs.readFileSync(badge,'utf8');
  assert.notEqual(updated,old);
  assert.ok(updated.includes(next.match(/\d+\/100/)[0]));
  fs.appendFileSync(badge,'<!-- keep my edit -->');
  assert.throws(()=>run('--refresh-badge'),/unmanaged/);
  assert.equal(fs.readFileSync(badge,'utf8'), updated+'<!-- keep my edit -->');
  fs.rmSync(badge);
  fs.linkSync(card,badge);
  assert.throws(()=>run('--refresh-badge'),/unmanaged/);
  fs.rmSync(badge);
  if (process.platform !== 'win32') {
    fs.symlinkSync(card,badge);
    assert.throws(()=>run('--refresh-badge'),/unmanaged/);
    assert.throws(()=>run('--card=founder-repo-check.svg'));
  }
  assert.equal(fs.readFileSync(card,'utf8'),image);
  console.log('Anonymous SVG and safe badge refresh passed.');
  console.log('Plan, confirmation, existing files and private exports passed.');
} finally { fs.rmSync(cwd,{recursive:true,force:true}); }
