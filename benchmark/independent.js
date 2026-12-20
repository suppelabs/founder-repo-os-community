'use strict';
// Fixed numerical matrix. No code or strings from a repository reach the shell.
const {execFileSync}=require('node:child_process');
const evidence=require('../bin/script-evidence');
const rows=[];
for(const op of ['||',';']){
 const commands=[];
 for(let n=0;n<512;n++)for(const first of ['true','false'])
   commands.push('('+first+' '+op+' exit '+n+'); echo $?');
 const codes=execFileSync('/bin/sh',['-s'],{input:commands.join('\n')+'\n',encoding:'utf8',env:{LC_ALL:'C'}}).trim().split('\n').map(Number);
 if(codes.length!==1024)throw Error('Missing exit status');
 for(let n=0;n<512;n++){
  const result=evidence({test:'node --test '+op+' exit '+n},()=>false)('test');
  const expected=codes[2*n]===0 && codes[2*n+1]!==0?'pass':'fail';
  rows.push({op,n,expected,actual:result===null?'pass':result===undefined?'unknown':'fail'});
 }
}
console.log(JSON.stringify(rows));
if(rows.some(r=>r.actual!==r.expected))process.exitCode=1;
