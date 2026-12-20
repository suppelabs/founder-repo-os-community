'use strict';
// Redacted command excerpts and declared names only. No package scripts run.
const assert=require('node:assert/strict');
const {diagnostics}=require('../../bin/live');
const cases=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
const records=[];
for(const [repo,manifestHash,guideHash,commands,names] of cases){
 assert(/^[a-f0-9]{64}$/.test(manifestHash)&&/^[a-f0-9]{64}$/.test(guideHash));
 for(const command of commands){
  const key=command.split(/\s+/).pop();
  assert(names.includes(key));
  for(const removed of [false,true]){
   const uri='file:///case/README.md';
   const scripts=Object.fromEntries(names.filter(n=>!removed||n!==key).map(n=>[n,'placeholder']));
   const docs=new Map([[uri,command],['file:///case/package.json',JSON.stringify({scripts})]]);
   const flagged=diagnostics(docs).get(uri).some(x=>x.code==='agent-commands');
   records.push({repo,command,removed,flagged});
  }
 }
}
console.log(JSON.stringify(records,null,2));
assert(records.length>0&&records.every(r=>r.removed===r.flagged));
