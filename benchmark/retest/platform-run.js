'use strict';
// Run from the extracted source tree on the actual OS with Node and Git.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const files=fs.readdirSync(path.join(root,'test')).filter(x=>x.endsWith('.test.js'))
 .sort().map(x=>path.join('test',x)).concat(['editor/workspace.test.js']);
const suites=files.map(file=>{
 const p=spawnSync(process.execPath,[file],{cwd:root,timeout:180000});
 const status=p.status===0?'PASS':'FAIL';
 console.error(status,file);
 return {file,status,exit:p.status};
});
console.log(JSON.stringify({os:process.platform,arch:process.arch,release:os.release(),node:process.version,suites},null,2));
if(suites.some(x=>x.status!=='PASS'))process.exitCode=1;
