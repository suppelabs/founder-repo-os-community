'use strict';
const assert=require('node:assert/strict');
const context=require('../bin/context');
const audit=require('../bin/audit');
function fixture(text,manifest={},other={}) {
  const data={'README.md':text,'package.json':JSON.stringify(manifest),...other};
  const read=f=>data[f]||'';
  const exists=f=>Object.hasOwn(data,f);
  const listDir=f=>[...new Set(Object.keys(data).filter(p=>p.startsWith(f+'/')).map(p=>p.slice(f.length+1).split('/')[0]))];
  const checks=audit({read,exists,matchesTarget:f=>exists(f)||f.endsWith('/')&&listDir(f.slice(0,-1)).length,
    listDir,readme:'README.md',rules:[],tools:[]});
  return name=>checks.find(x=>x.id===name);
}
for (const guide of [
  'express /tmp/app && cd /tmp/app\nnpm start',
  'mkdir app\ncd app\nnpm init fastify\nnpm run dev\nnpm start',
  '### npm run-script\n\nBy default, the arguments are parsed.',
  '## A simple example\n~~~python\nprint(42)\n~~~\n$ python hello.py',
  'Create a file '+String.fromCharCode(96)+'main.py'+String.fromCharCode(96)+' with:\nRun python main.py'
]) {
  assert.equal(fixture(guide)('guide-commands').status,'skipped');
  assert.equal(fixture(guide+'\n## Development\nRun npm run missing')('guide-commands').blocking,true);
}
assert.equal(context.recursive('docs:dev','cd docs && npm run docs:dev'),false);
assert.equal(context.recursive('test:types','tsc && npm run test:types --workspaces --if-present'),false);
assert.equal(context.recursive('test','echo start && npm test'),true);
const pkg={workspaces:['apps/*'],scripts:{test:'node --test'}};
const child={'apps/ui/package.json':JSON.stringify({name:'@acme/ui',scripts:{test:'node test.js'}}),'apps/ui/test.js':'assert.ok(1)'};
for(const command of ['npm --workspace @acme/ui run test','pnpm --filter @acme/ui test','yarn workspace @acme/ui run test','npm test -w apps/ui']) {
  const result=fixture(command,pkg,child);
  assert.equal(result('workspace').members,1);
  assert.equal(result('guide-commands').status,'pass',command);
  assert.equal(fixture(command,pkg,{...child,'apps/ui/package.json':'{"name":"@acme/ui","scripts":{}}'})('guide-commands').blocking,true);
}
assert.equal(fixture('pnpm --filter @acme/ui test',{}, {...child,'pnpm-workspace.yaml':"packages:\n  - 'apps/*'\n"})('guide-commands').status,'pass');
assert.equal(fixture('npm run missing',pkg,child)('guide-commands').status,'skipped');
assert.equal(fixture('npm --workspace nope run test',pkg,child)('guide-commands').status,'skipped');
console.log('Command scope and workspace tests passed.');
assert.equal(fixture('npm run missing',{}, {'pnpm-workspace.yaml':'minimumReleaseAge: 100'})('guide-commands').blocking,true);
assert.equal(fixture('npm test',pkg,{...child,'apps/docs/guide.md':'# Guide'})('workspace').status,'pass');
