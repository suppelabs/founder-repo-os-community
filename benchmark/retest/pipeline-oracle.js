'use strict';
// Trusted constants only. Neither commands nor options come from a repository.
// A local shell function simulates a failing test runner. The last stage
// succeeds without receiving input. Run inside a fresh, empty directory.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const evidence=require('../../bin/script-evidence');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'frc-status-'));
const rows=[];
try{
 for(const runner of ['node --test','pytest','go test','cargo test','vitest','jest']){
  for(const exit of [1,2,7,125]){
   for(const stage of ['cat','tee','head','tail','sed -n 1p',"awk '1'"]){
    for(const operator of ['|','&&']){
     const test=runner+' '+operator+' '+stage;
     const fixed=runner.split(' ')[0]+'() { return '+exit+'; }\n'+test;
     const proc=spawnSync('/bin/sh',['-c',fixed],{cwd:dir,env:{LC_ALL:'C',PATH:'/usr/bin:/bin'},timeout:2000,stdio:['ignore','pipe','pipe']});
     if(![0,exit].includes(proc.status)||proc.stderr.length)throw Error('Oracle failed');
     const verdict=evidence({test},()=>true)('test');
     rows.push({test,exit,masked:proc.status===0,detected:!!verdict,unknown:verdict===undefined});
    }
   }
  }
 }
 const missed=rows.filter(r=>r.masked&&!r.detected).length;
 const falsePositives=rows.filter(r=>!r.masked&&r.detected).length;
 console.log(JSON.stringify({cases:rows.length,missed,falsePositives,unknown:rows.filter(r=>r.unknown).length,rows}));
 if(missed||falsePositives)process.exitCode=1;
}finally{fs.rmSync(dir,{recursive:true,force:true});}
