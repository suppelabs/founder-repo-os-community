'use strict';
// Trusted test strings only. Compare all four outcomes of two shell commands.
const {execFileSync}=require('node:child_process');
const evidence=require('../bin/script-evidence');
const programs=[];
for(const lead of ['checkA && checkB','(checkA && checkB)','checkA && (checkB || exit 3)','(checkA || exit 2) && checkB']){
 for(const after of ['',' || false',' || (echo error; exit 2)',' && echo done',' || (false || true)',' && (echo ok; true)',' || (true && exit 5)',' || exit 0',' || (echo skipped && true)','; exit $?','; true','; false']){
   programs.push(lead+after);
 }
}
const rows=programs.map(program=>{
 const statuses=[];
 for(const a of ['true','false'])for(const b of ['true','false']){
  const cmd=program.replace('checkA',a).replace('checkB',b);
  const out=execFileSync('/bin/sh',['-c','( '+cmd+' ) >/dev/null; echo $?'],{env:{LC_ALL:'C'},encoding:'utf8',timeout:2000});
  statuses.push(Number(out.trim()));
 }
 const expected=statuses[0]===0 && statuses.slice(1).every(Boolean);
 const result=evidence({test:program},()=>false)('test');
 return {program,statuses,expected,actual:result===undefined?'unknown':result===null};
});
console.log(JSON.stringify(rows,null,2));
if(rows.some(r=>r.actual!==r.expected))process.exitCode=1;
