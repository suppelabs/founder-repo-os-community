'use strict';
// Run only with trusted local scanner builds. Do not execute example strings.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const hash=require('node:crypto').createHash('sha256');
const input=fs.readFileSync('rules.json');
assert.equal(hash.update(input).digest('hex'),'13bd83c195a192e2d53b119089d55bbee42663f8406f6f5cb7902dc3c4a212c3');
const prior=require(path.resolve(process.argv[2],'bin/inspect'));
const current=require('../../bin/inspect');
const rules=new Map(JSON.parse(input).rules.map(r=>[r.id,r]));
const rows=JSON.parse(fs.readFileSync('all.json'));
assert.equal(rows.length,733);
assert.equal(new Set(rows.map(r=>r[0])).size,733);
const results=[];
for(const [id,file] of rows){
 const source=rules.get(id).good_example;
 assert.equal(typeof source,'string');
 function run(inspect){
  return new Set(inspect({read:f=>f===file?source:'',exists:f=>f===file,
   matchesTarget:f=>f===file,listDir:d=>file.startsWith(d+'/')?[file.slice(d.length+1).split('/')[0]]:[],
   rules:[],readme:null,prTemplate:null}).map(x=>x.id));
 }
 const before=run(prior),added=[...run(current)].filter(x=>!before.has(x));
 if(added.length)results.push({id,added});
}
console.log(JSON.stringify(results));
