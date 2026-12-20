'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {collect}=require('./workspace');
async function run(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'frc workspace '));
 try{
  const roots=['app','other'].map(n=>path.join(tmp,n));
  function put(file,text='sample'){
   const f=path.join(tmp,file);
   fs.mkdirSync(path.dirname(f),{recursive:true});
   fs.writeFileSync(f,text);
  }
  put('app/AGENTS.md');put('other/lib/package.json','{}');
  put('app/.git/README.md');put('app/node_modules/CLAUDE.md');
  put('other/README.md','a'.repeat(262145));put('outside/AGENTS.md');
  fs.symlinkSync(path.join(tmp,'outside'),path.join(tmp,'app','link'),'junction');
  const result=await collect(roots);
  assert.deepEqual([...result.files.values()],['sample','{}']);
  assert.equal(result.skipped,1);
  assert.equal((await collect(roots,()=>true)).files.size,0);
  for(let i=0;i<515;i++)put('app/'+i+'/README.md');
  const cap=await collect(roots);
  assert.equal(cap.files.size,512);
  assert(cap.skipped);
  console.log('Workspace boundaries, size limits, cancellation and nested roots passed.');
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
