'use strict';
const assert=require('node:assert/strict');
const evidence=require('../bin/script-evidence');
const probe=test=>evidence({test},()=>false)('test');
for(const s of ['(verify && echo done) || (echo error; exit 7)','verify || (echo error && false)','(verify || exit 1) && echo ok','verify && (true || false)','verify || exit 2; echo done','(verify; exit $?)'])assert.equal(probe(s),null,s);
for(const s of ['(verify || true) && echo ok','verify && (echo ok; false)','(verify || exit 1); true','verify || (false || true)','(verify && echo ok) || (exit 0)','true || verify'])assert.equal(typeof probe(s),'string',s);
for(const s of ['verify | cat','verify || retry','verify &&','(verify','(verify) extra','verify > result','verify && $(which test)','('.repeat(40)+'verify'+')'.repeat(40)])assert.equal(probe(s),undefined,s);
console.log('Nested command control flow passed.');
for(const runner of ['node --test','pytest','go test','cargo test','vitest','jest']){
  for(const filter of ["awk '1'",'awk "1"', 'awk 1']){
    assert.equal(probe(runner+' && '+filter),null);
    assert.match(probe(runner+' | '+filter),/pipeline/);
  }
  for(const tail of ["awk '$1'","awk '1' extra","awk '1; exit 0'",'awk "$(echo 1)"'])
    assert.equal(probe(runner+' && '+tail),undefined);
}
assert.match(probe("npm run absent && awk '1'"),/spelling/);
assert.match(probe("false && awk '1'"),/failure/);
const options=require('../bin/npm-options');
for(const c of ['npm --silent run qa','npm -s run qa','npm run --silent qa','npm --loglevel=error run qa','npm run --loglevel warn qa']){
 assert.equal(options(c),'npm run qa');
 assert.match(probe(c),/spelling/);
 assert.equal(evidence({test:c,qa:'node --test'},()=>true)('test'),null);
}
for(const c of ['npm run qa -- --silent','npm run --if-present qa','npm --prefix other run qa','npm run -w pkg qa','pnpm run --silent qa'])assert.equal(options(c),c);
