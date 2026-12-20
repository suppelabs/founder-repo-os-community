'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'frc-parallel-'));
const mkdir=fs.mkdirSync,getHome=os.homedir;
const repo=path.join(dir,'repo');
const save=()=>require('../bin/recovery').save(repo,[{name:'AGENTS.md',before:null,after:'demo'}]);
try{
 mkdir(repo);
 for(const type of ['directory','file']){
  const home=path.join(dir,type);
  mkdir(home);
  os.homedir=()=>home;
  const target=path.join(fs.realpathSync(home),'.founder-repo-check');
  fs.mkdirSync=(p,options)=>{
   if(p===target){
    if(type==='directory')mkdir(p,options);
    else fs.writeFileSync(p,'occupied');
   }
   return mkdir(p,options);
  };
  if(type==='directory')assert.ok(save());
  else assert.throws(save);
 }
 console.log('Concurrent creation tolerated only for a valid private directory.');
}finally{
 fs.mkdirSync=mkdir;os.homedir=getHome;
 fs.rmSync(dir,{recursive:true,force:true});
}
