'use strict';
const fs=require('node:fs'),path=require('node:path');
const hash=value=>require('node:crypto').createHash('sha256').update(JSON.stringify(value)).digest('hex');
module.exports=function history({root,score,tools,diagnostics,baseline,snapshot}){
 const valid=f=>/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,80}\.json$/.test(f) && !/^(?:package(-lock)?|tsconfig|mcp|jsconfig|composer|manifest)\.json$/i.test(f);
 const counts=new Map();
 const items=diagnostics.map(d=>{
   const fingerprint=hash([d.id,d.file,d.cause,d.fix,d.related?.file,...(d.identity===undefined?[]:[d.identity])]);
   const occurrence=counts.get(fingerprint)||0;
   counts.set(fingerprint,occurrence+1);
   return {id:d.id,key:hash([fingerprint,occurrence])};
 });
 const scope=hash([...tools].sort());
 const current={version:1,scope,score,items};
 let delta;
 if(baseline){
   if(!valid(baseline))throw Error();
   const old=JSON.parse(require('./files')(root).read(baseline));
   if(old.version!==1 || old.scope!==scope || !Number.isInteger(old.score) || old.score<0 || old.score>100 ||
     !Array.isArray(old.items) || old.items.some(x=>typeof x?.id!=='string' || !/^[\w.-]{1,80}$/.test(x.id) ||
     typeof x.key!=='string' || !/^[a-f0-9]{64}$/.test(x.key)))throw Error();
   const before=new Set(old.items.map(i=>i.key)),after=new Set(items.map(i=>i.key));
   delta={previous:old.score,change:score-old.score,
     added:diagnostics.filter((_,i)=>!before.has(items[i].key)),
     resolved:old.items.filter(i=>!after.has(i.key)).map(i=>i.id)};
 }
 if(snapshot){
   const text=JSON.stringify(current)+'\n';
   if(!valid(snapshot)||Buffer.byteLength(text)>524288)throw Error();
   fs.writeFileSync(path.join(root,snapshot),text,{flag:'wx',mode:0o600});
 }
 return delta;
};
