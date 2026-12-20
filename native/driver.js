'use strict';
// Parent only. Every timed call starts a separate process, including its Git children.
const {execFileSync}=require('node:child_process');
const rows=[];
for(let trial=0;trial<3;trial++){
 for(const [project,d] of process.argv.slice(2).entries()){
  const modes=[['native',['./frc','--apple-git']],['node',['node','bin/check.js']]];
  if((trial+project)%2)modes.reverse();
  let reference;
  for(const [mode,[bin,...args]] of modes){
   const start=process.hrtime.bigint();
   const bytes=execFileSync(bin,[...args,d,'--json'],{timeout:30000,maxBuffer:16<<20});
   const ms=Number(process.hrtime.bigint()-start)/1e6;
   const report=JSON.parse(bytes);
   require('node:assert/strict').notEqual(report.envStatus,'unknown');
   if(reference)require('node:assert/strict').deepEqual(report,reference);
   reference=report;
   rows.push({mode,project,trial,ms});
  }
 }
}
console.log(JSON.stringify(rows));
