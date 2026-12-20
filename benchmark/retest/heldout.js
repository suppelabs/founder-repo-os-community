'use strict';
// Run with node benchmark/retest/heldout.js path/to/held.json.
// Records are package, version, SHA-256 of the script, literal test script.
const assert=require('node:assert/strict');
const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const rows=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
const items=[];
for(const [pkg,version,digest,script] of rows){
 assert.equal(hash(script),digest);
 assert(script.trim());
 const id=hash(pkg+'@'+version);
 const tool=['npm','pnpm','yarn','bun'][parseInt(id[0],16)%4];
 const doc=['AGENTS.md','CLAUDE.md','README.md','GEMINI.md'][parseInt(id[1],16)%4];
 const name='verify:'+id.slice(0,7);
 for(const missing of [false,true]){
  const uri='file:///repro/'+doc;
  const manifest=JSON.stringify({scripts:{[missing?'alternative':name]:script}});
  items.push({id,missing,tool,uri,manifest,guide:'# Checks\nRun '+tool+' run '+name+' before merging.'});
 }
}
assert(rows.length&&new Set(items.map(x=>x.id)).size===rows.length);
const seal=hash(JSON.stringify(items));
const {diagnostics}=require('../../bin/live');
const outcomes=items.map(({id,missing,tool,uri,manifest,guide})=>{
 const result=diagnostics(new Map([[uri,guide],['file:///repro/package.json',manifest]]));
 return {id,tool,missing,flag:result.get(uri).some(x=>x.code==='agent-commands')};
});
console.log(JSON.stringify({seal,outcomes},null,2));
