'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {resolve,links}=require('../bin/links');
const {spawnSync}=require('node:child_process');
for(const api of [path.win32,path.posix]){
 const base=api.resolve(api===path.win32?'C:\\repo':'/repo');
 for(const [text,output] of [['../README.md','README.md'],['./a%20b.md','docs/a b.md'],['../../outside',null],['%2e%2e/%2e%2e/out',null],['%5C%5Chost%5Cshare',null],['C:/absolute',null],['file%3Astream',null],['%00',null],['%zz',null]]){
   const dest=resolve('docs/index.md',text);
   assert.equal(dest,output);
   if(dest)assert.equal(api.relative(base,api.resolve(base,dest)),output.replaceAll('/',api.sep));
 }
}
const md='~~~\r\n[x](missing)\r\n~~~\r\n<!-- [bad](x) -->\r\n[Guide](a(b).md)\r\n[Space](<a b.md>)';
assert.deepEqual(links('README.md',md,f=>['a(b).md','a b.md'].includes(f)).map(x=>[x.line,x.ok]),[[5,true],[6,true]]);
const root=fs.mkdtempSync(path.join(os.tmpdir(),'frc check ä '));
try{
 const write=(p,t)=>fs.writeFileSync(path.join(root,p),t);
 write('README.md',md);write('a(b).md','');write('a b.md','');
 write('AGENTS.md','Never skip tests.\r\n');
 write('package.json',JSON.stringify({scripts:{test:'(node --test && echo done) || exit 3'}}));
 for(const [file,text] of [['.cursor/rules/main.mdc','---\r\nglobs: frontend/**\r\n---\r\nNever push to main.'],['.github/instructions/api.instructions.md','---\r\napplyTo: backend/**\r\n---\r\nAlways push to main.']]){
   fs.mkdirSync(path.join(root,path.dirname(file)),{recursive:true});write(file,text);
 }
 const scan=()=>{
  const p=spawnSync(process.execPath,[require.resolve('../bin/check'),'--json'],{cwd:root,encoding:'utf8'});
  assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout).audit;
 };
 const before=scan();
 for(const id of ['links','test','conflict-push'])assert.equal(before.find(x=>x.id===id).status,'pass',id);
 write('.github/instructions/api.instructions.md','---\r\napplyTo: frontend/**\r\n---\r\nAlways push to main.');
 assert.equal(scan().find(x=>x.id==='conflict-push').blocking,true);
 console.log('Portable checks passed on '+process.platform+' '+process.arch+' '+process.version);
}finally{fs.rmSync(root,{recursive:true,force:true});}
const batch=require.resolve('../bin/batch');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'frc batch '));
try{
 const run=args=>spawnSync(process.execPath,[batch,...args],{cwd:dir,encoding:'utf8'});
 assert.equal(run(['--fix']).status,2);
 const r=run([dir,dir]);
 assert.equal(r.status,0,r.stderr);
 const rows=r.stdout.trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0],rows[1]);
 assert.deepEqual(fs.readdirSync(dir),[]);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
