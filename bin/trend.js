'use strict';
module.exports=function trend(root,names){
 if(names.length<2||names.length>32||new Set(names).size!==names.length)throw Error();
 const files=require('./files')(root);
 let scope,last,previous;
 const lines=['Readiness history · supplied order','     Score                     New   Resolved'];
 for(const [i,name] of names.entries()){
  if(!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,80}\.json$/.test(name))throw Error();
  const {score,version,items,scope:key}=JSON.parse(files.read(name));
  if(version!==1||typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key)||i&&scope!==key||
     !Number.isInteger(score)||score<0||score>100||!Array.isArray(items))throw Error();
  const ids=new Set(items.map(x=>x.key));
  if(ids.size!==items.length||items.some(x=>typeof x.id!=='string'||!/^[\w.-]{1,80}$/.test(x.id)||
    typeof x.key!=='string'||!/^[a-f0-9]{64}$/.test(x.key)))throw Error();
  const diff=(a,b)=>String([...a].filter(v=>!b.has(v)).length).padStart(6);
  lines.push(String(i+1).padStart(2)+'   '+String(score).padStart(3)+' '+ '█'.repeat(Math.round(score/5)).padEnd(20)+
    (last?diff(ids,last)+diff(last,ids)+'    '+(score>previous?'+':'')+(score-previous):'     —     —'));
  scope=key;last=ids;previous=score;
 }
 return lines.join('\n');
};
