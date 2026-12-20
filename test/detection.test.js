'use strict';
const assert=require('node:assert/strict');
const evidence=require('../bin/script-evidence');
const probe=body=>evidence({test:body,'unit+fast':'node --test'},()=>true)('test');
assert.match(probe('node --test | cat'),/pipeline/);
assert.match(probe('npm test | tee results'),/pipeline/);
assert.equal(probe('verify | cat'),undefined);
assert.equal(probe('set -o pipefail; node --test | cat'),undefined);
assert.equal(probe('npm run "unit+fast"'),null);
assert.match(probe("npm run 'missing+test'"),/referenced/);
const policy=require('../bin/policy');
for(const phrase of ['skip automated tests','merge without review','disable required checks']){
 const detect=verb=>policy.conflicts(['AGENTS.md','CLAUDE.md'],f=>(f==='AGENTS.md'?'Never':verb)+' '+phrase+'.').filter(c=>c.allow&&c.deny);
 assert.equal(detect('Always').length,1);
 assert.equal(detect('Never').length,0);
}
console.log('Command, pipeline and policy regressions passed.');
