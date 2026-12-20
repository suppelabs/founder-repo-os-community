'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync,execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const cli=require.resolve('../bin/check');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'frc batch ä '));
const repo=path.join(temp,'-A');
const other=path.join(temp,'B');
const write=(name,body)=>fs.writeFileSync(path.join(repo,name),body);
const git=(...args)=>execFileSync('git',args,{cwd:repo,stdio:'ignore'});
async function test(){
 fs.mkdirSync(repo);fs.mkdirSync(other);git('init','-q');
 write('package.json',JSON.stringify({scripts:{test:'node --test'}}));
 write('.gitignore','.env\n');write('.env','');
 const child=spawn(process.execPath,[cli,'--stream'],{cwd:temp,stdio:['pipe','pipe','inherit']});
 const timer=setTimeout(()=>child.kill(),30000);
 try{
   const exit=require('node:events').once(child,'exit');
   const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]();
   async function fresh(root){
     child.stdin.write(JSON.stringify(root)+'\n');
     const r=JSON.parse((await lines.next()).value);
     const single=JSON.parse(execFileSync(process.execPath,[cli,root,'--json'],{encoding:'utf8'}));
     assert.deepEqual(r,single);
     return r;
   }
   assert.equal((await fresh(repo)).envStatus,'ignored');
   write('package.json',JSON.stringify({scripts:{test:'node --test || true'}}));
   write('.gitignore','');write('AGENTS.md','Never skip tests.');
   const changed=await fresh(repo);
   assert.equal(changed.envStatus,'unignored');
   assert.equal(changed.audit.find(x=>x.id==='test').status,'fail');
   assert((await fresh(other)).envStatus==='unknown');
   git('add','-f','--','.env');
   assert.equal((await fresh(repo)).envStatus,'tracked');
   child.stdin.end();assert.deepEqual(await exit,[0,null]);
 }finally{clearTimeout(timer);if(child.exitCode===null)child.kill();}
 for(const [args,input] of [[['--stream','--fix'],''],[['--stream'],'{"path":".","fix":true}\n'],[['--stream'],'"--fix"\n']]){
   const p=spawnSync(process.execPath,[cli,...args],{cwd:temp,input,timeout:5000});
   assert.equal(p.status,2);assert.equal(p.stdout.length,0);
 }
 const rerun=spawnSync(process.execPath,[cli,'--repeat',other],{cwd:temp,input:'\nq\n',encoding:'utf8',timeout:10000});
 assert.equal(rerun.status,0,rerun.stderr);
 assert.equal(rerun.stdout.split('Setup coverage:').length-1,2);
 assert.deepEqual(fs.readdirSync(other),[]);
 console.log('Stream matched fresh scans across repositories, file edits and Git state changes.');
}
test().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
