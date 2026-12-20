'use strict';
// Run separately on each target. Do not infer platform support from cross builds.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync:exec}=require('node:child_process');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const temp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'frc platform ä '));
const dest=path.join(temp,process.platform==='win32'?'check.exe':'check');
const d=path.join(temp,'repo with spaces');
const checks=[];
function node(...args){return exec(process.execPath,args,{cwd:root,timeout:120000,encoding:'utf8'});}
try{
 fs.mkdirSync(d);
 node('native/build.js',dest);
 node('test/portable.test.js');
 const write=(name,body)=>fs.writeFileSync(path.join(d,name),body);
 const git=(...args)=>exec('git',args,{cwd:d,timeout:15000});
 git('init','-q');
 write('.gitignore','!.env\r\n');
 write('.env','PRIVATE_SENTINEL');
 write('README.md','# Sample\r\n[Guide](<café guide.md>)\r\n');
 write('café guide.md','A document with a space in its name.');
 write('test.js','require("node:assert").ok(true);');
 for(const [command,status] of [["node --test && awk '1'",'pass'],["node --test | awk '1'",'fail'],['npm run absent','fail']]){
  write('package.json',JSON.stringify({name:'demo',scripts:{test:command}}));
  const raw=exec(dest,[d,'--json'],{encoding:'utf8',timeout:15000});
  assert(!raw.includes('PRIVATE_SENTINEL'));
  const r=JSON.parse(raw);
  assert.deepEqual(r,JSON.parse(node('bin/check.js',d,'--json')));
  assert.equal(r.audit.find(a=>a.id==='test').status,status);
  assert.equal(r.envStatus,'unignored');
  checks.push(status);
 }
 write('.gitignore','.env\r\n');
 for(const status of ['ignored','tracked']){
  if(status==='tracked')git('add','-f','--','.env');
  const r=JSON.parse(exec(dest,[d,'--json'],{timeout:15000,encoding:'utf8'}));
  assert.equal(r.envStatus,status);
  assert.deepEqual(r,JSON.parse(node('bin/check.js',d,'--json')));
  checks.push(status);
 }
 console.log(JSON.stringify({os:process.platform,release:os.release(),arch:process.arch,
   node:process.version,rust:exec('rustc',['--version'],{encoding:'utf8'}).trim(),checks}));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
