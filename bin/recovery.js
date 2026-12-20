'use strict';
// Local preimages for a trusted, stationary working tree. Never follow a
// repository-provided restore path or take a backup location from a plan.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const allowed=new Set([...Object.values(require('./adapters')),'AI_AGENT_RULES.md',
 '.cursor/rules/pull-requests.mdc','docs/DECISIONS.md','docs/REVIEW_CHECKLIST.md',
 '.github/REVIEW_CHECKLIST.md','REVIEW_CHECKLIST.md']);
const valid=name=>typeof name==='string'&&(allowed.has(name)||/^(?:(?:docs|\.github)\/)?pull_request_template\.md$/i.test(name));
function check(ok){if(!ok)throw Error('Recovery check failed');}
function store(root,create){
 const home=fs.realpathSync(os.homedir());
 let current=home;
 for(const part of ['.founder-repo-check','backups',hash(root)]){
  current=path.join(current,part);
  const rel=path.relative(root,current);
  check(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel));
  if(create){
   // A concurrent scan may have created this component first. Verify
   // ownership, type and permissions below even on EEXIST.
   try{fs.mkdirSync(current,{mode:0o700});}
   catch(error){if(error.code!=='EEXIST')throw error;}
  }
  const st=fs.lstatSync(current);
  check(st.isDirectory()&&!st.isSymbolicLink());
  if(process.getuid)check(st.uid===process.getuid()&&!(st.mode&0o077));
 }
 return current;
}
function save(root,items){
 if(!items.length)return;
 const dir=store(root,true);
 const id=crypto.randomUUID();
 const entries=items.map(({name,before,after})=>{
  check(valid(name));
  return {name,before,expected:after===null?null:hash(after)};
 });
 const data=JSON.stringify({version:1,project:hash(root),id,entries});
 const key=id+'-'+hash(data);
 const file=path.join(dir,key+'.json');
 const fd=fs.openSync(file,'wx',0o600);
 try{fs.writeFileSync(fd,data);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 check(fs.readFileSync(file,'utf8')===data);
 console.log('Private backup verified. Preview recovery with --restore='+key);
 return key;
}
function restore(root,key,approval,snapshot){
 check(/^[0-9a-f-]{36}-[a-f0-9]{64}$/.test(key));
 const file=path.join(store(root,false),key+'.json');
 const st=fs.lstatSync(file);
 check(st.isFile()&&st.nlink===1&&st.size<=32000000);
 const raw=fs.readFileSync(file,'utf8');
 check(hash(raw)===key.slice(37));
 const {version,project,id,entries}=JSON.parse(raw);
 check(version===1&&project===hash(root)&&id===key.slice(0,36)&&Array.isArray(entries));
 const seen=new Set(),edits=[];
 for(const {name,before,expected} of entries){
  check(valid(name)&&!seen.has(name));seen.add(name);
  check(before===null||(typeof before.text==='string'&&Number.isInteger(before.mode)&&before.mode>=0&&before.mode<=511));
  const now=snapshot(root,name);
  if(JSON.stringify(now)===JSON.stringify(before))continue;
  check((now===null?null:hash(now.text))===expected);
  edits.push({name,before:now,after:before?.text??null,mode:before?.mode});
 }
 const digest=hash(JSON.stringify([key,root,edits]));
 if(!edits.length)return console.log('Already restored.');
 if(!approval.length){
  for(const e of edits)console.log((e.after===null?'Remove newly created file ':'Restore previous contents of ')+e.name);
  return console.log('Review locally. Repeat with --confirm='+digest);
 }
 check(approval.length===1&&approval[0]==='--confirm='+digest);
 save(root,edits);
 for(const {name,before,after,mode} of edits){
  const dest=path.join(root,name);
  const unchanged=()=>check(JSON.stringify(snapshot(root,name))===JSON.stringify(before));
  unchanged();
  if(after===null){fs.unlinkSync(dest);continue;}
  const tmp=dest+'.frc-'+crypto.randomUUID();
  const fd=fs.openSync(tmp,'wx',0o600);
  try{
   try{fs.writeFileSync(fd,after);fs.fchmodSync(fd,mode);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   unchanged();
   if(before)fs.renameSync(tmp,dest);else fs.linkSync(tmp,dest);
  }finally{fs.rmSync(tmp,{force:true});}
 }
 console.log('Recovery completed.');
}
module.exports={save,restore};
