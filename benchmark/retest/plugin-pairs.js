'use strict';
// Pass a directory containing sealed.json, seal.sha256 and controls/<digest>.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const digest=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const read=f=>fs.readFileSync(path.join(process.argv[2],f));
const data=read('sealed.json');
assert.equal(digest(data),read('seal.sha256').toString().split(' ')[0]);
const fixtures=JSON.parse(data);
assert.equal(new Set(fixtures.map(x=>x[0])).size,57);
const inspect=require('../../bin/inspect');
function flags(obj){
 const file='.claude-plugin/plugin.json';
 const issues=inspect({read:f=>f===file?JSON.stringify(obj):'',exists:f=>f===file,
   matchesTarget:()=>false,listDir:()=>[],rules:[],readme:null,prTemplate:null});
 return [...new Set(issues.filter(x=>x.file===file).map(x=>x.id))];
}
const mutations={
 'missing-name':['plugin-name',{name:undefined}],
 'invalid-version':['plugin-version',{version:'1..invalid'}],
 'invalid-homepage':['plugin-homepage',{homepage:'not a URL'}],
 'author-without-name':['plugin-author',{author:{}}]
};
const results=[];
for(const [id,hash,cases] of fixtures){
 assert.match(id,/^[a-f0-9]{64}$/);
 const bytes=read('controls/'+id);
 assert.equal(digest(bytes),hash);
 const obj=JSON.parse(bytes),original=flags(obj);
 assert.deepEqual(cases,['original',...Object.keys(mutations)]);
 const missed=[];
 for(const [key,[code,change]] of Object.entries(mutations)){
  if(original.includes(code)||!flags({...obj,...change}).includes(code))missed.push(key);
 }
 results.push({id,original,missed});
}
console.log(JSON.stringify(results,null,2));
