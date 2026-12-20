'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync:exec}=require('node:child_process');
const assert=require('node:assert/strict');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'frc040-'));
const run=(...options)=>exec(process.execPath,[path.resolve(__dirname,'../bin/check.js'),d,...options],{encoding:'utf8',stdio:'pipe'});
const read=p=>fs.readFileSync(path.join(d,p),'utf8');
const put=(p,s)=>fs.writeFileSync(path.join(d,p),s);
try{
 exec('git',['init','-q',d]);
 const fix=run('--fix');
 assert.match(fix,/roll back/);
 assert.equal(fs.existsSync(path.join(d,'AI_AGENT_RULES.md')),false);
 run('--fix',fix.match(/--confirm=[a-f0-9]+/)[0]);
 assert.doesNotMatch(run('--fix'),/roll back/);
 const sync=['--sync','--tools=amazonq,continue'];
 const plan=run(...sync);
 run(...sync,plan.match(/--confirm=[a-f0-9]+/)[0]);
 assert.match(run(...sync),/No changes/);
 for(const tool of ['amazonq','continue']){
  const file='.'+tool+'/rules/guardrails.md';
  assert.match(read(file),/Never push/);
  for(const [suffix,body] of [['empty','<!-- empty -->'],['merge','<<<<<<< HEAD\na\n=======\nb\n>>>>>>> other'],['secret','token: '+ 'x'.repeat(22)]]){
   put(file,body);
   const report=JSON.parse(run('--json'));
   assert.ok(report.diagnostics.some(x=>x.id==='integration-'+tool+'-'+suffix),suffix);
   if(suffix==='merge')assert.throws(()=>run(...sync));
  }
 }
 const report=require('../bin/pr-summary')([{id:'agent-commands',status:'fail'},{id:'bad text',status:'skipped'}],[{file:'bad text'}]);
 assert.match(report,/Correct missing scripts/);
 assert.doesNotMatch(report,/bad text/);
 assert.match(report,/1 skipped/);
}finally{fs.rmSync(d,{recursive:true,force:true});}
