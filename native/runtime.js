const root=_io('root',''),args=[],reportOnly=true;
const normalize=p=>{
 const out=[];
 for(const part of p.split('/')){
  if(!part||part==='.')continue;
  if(part==='..'&&out.length&&out.at(-1)!=='..')out.pop();
  else out.push(part);
 }
 return (p.startsWith('/')?'/':'')+(out.join('/')||'.')+(p.endsWith('/')?'/':'');
};
const path={posix:{normalize,join:(...xs)=>normalize(xs.filter(Boolean).join('/')),dirname:p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'.'},
 join:(_,relative)=>relative||'.',win32:{isAbsolute:p=>/^(?:[a-z]:)?[\\/]/i.test(p)}};
const dirs=new Map(),types=new Map(),bodies=new Map();
let entriesLeft=8000,charsLeft=2**21;
function type(p){
 if(!types.has(p)){
  const split=p.indexOf('/');
  const parent=split>0?p.slice(0,split):'';
  if(parent&&parent!=='.'&&type(parent)!=='D')types.set(p,'');
  else types.set(p,_io('type',p));
 }
 return types.get(p);
}
function body(p){
 if(types.has(p)&&type(p)!=="F")return "";
 if(bodies.has(p))return bodies.get(p);
 const text=_io('read',p);
 if(text.length<=charsLeft&&bodies.size<256){charsLeft-=text.length;bodies.set(p,text);}
 return text;
}
const entries=p=>{
 if(dirs.has(p))return dirs.get(p).slice();
 if(p!=='.'&&type(p)!=='D')return [];
 const raw=_io('list',p);
 const data=raw?raw.split('\0').map(e=>({name:e.slice(1),isFile:()=>e[0]==='F',isDirectory:()=>e[0]==='D',isSymbolicLink:()=>e[0]==='L'})):[];
 if(data.length<=entriesLeft&&dirs.size<1000){
  entriesLeft-=data.length;
  dirs.set(p,data.slice());
  for(const entry of data)types.set((p==='.'?'':p+'/')+entry.name,entry.isDirectory()?'D':entry.isFile()?'F':entry.isSymbolicLink()?'':'X');
 }
 return data;
};
const fs={readdirSync:entries};
const api={fileSize:p=>{const n=_io('size',p);return n?Number(n):null;},read:body,exists:p=>!!type(p),entries,listDir:p=>entries(p).map(e=>e.name),
 matchesTarget:p=>type(p.replace(/\/$/,''))===(p.endsWith('/')?'D':'F')};
const cache=new Map([['./files',()=>api],['path',path],['node:path',path]]);
function require(name){
 if(!cache.has(name)){
  const mod={exports:{}};
  if(!modules[name])throw Error('Unsupported module '+name);
  modules[name](mod,mod.exports,require);
  cache.set(name,mod.exports);
 }
 return cache.get(name);
}
// JavaScriptCore lacks the browser URL global. Accept simple HTTP(S)
// destinations only. Unusual authorities are marked for manual review.
class URL {
 constructor(raw){
  const m=/^(https?):\/\/([^\/?#\\\s]+)([^?#]*)(\?[^#]*)?(?:#.*)?$/i.exec(raw.trim());
  if(!m)throw Error();
  const host=/^([a-z0-9._-]+|\[::1\])(?::(\d+))?$/i.exec(m[2]);
  if(!host||Number(host[2])>65535)throw Error();
  if(/\d$/.test(host[1])&&/^\d+$/.test(host[1].split('.').pop())&&
   !(host[1].split('.').length===4&&host[1].split('.').every(n=>/^(?:0|[1-9]\d{0,2})$/.test(n)&&+n<256)))throw Error();
  this.protocol=m[1].toLowerCase()+':';
  this.search=m[4]==='?'?'':m[4];
 }
}
api.readCargo=(name,budget)=>{
 const result=_io('cargo:'+budget,name);
 if(result.startsWith('raw:')){bodies.set(name,result.slice(4));return null;}
 const i=result.indexOf(':');
 return {length:Number(result.slice(0,i)),code:result.slice(i+1)};
};
api.discover=()=>_io('discovery','').split('\0');
api.inspectRust=()=>{
 const raw=_io('rust','');
 if(!raw)return null;
 const [tests,assertions,manifests,limited]=raw.split(',');
 return {tests:Number(tests),assertions:assertions==='true',manifests:Number(manifests),limited:limited==='true'};
};
api.candidateFiles=()=>_io('candidates','').split('\0').filter(Boolean);
function scoreParts(op,input,size){
 const parts=_io(op,input).split(',').map(Number);
 if(parts.length!==size||!parts.every(Number.isFinite))throw Error('Invalid native score');
 return parts;
}
api.groupScore=(weight,passed,total)=>scoreParts('groupScore',[weight,passed,total].join(','),2);
api.gradeScore=(groups,blocked,uncertain)=>scoreParts('gradeScore',
 (blocked?'1':'0')+(uncertain?'1':'0')+'|'+groups.map(g=>[g.applicable?g.weight:0,g.points].join(',')).join(';'),4);
