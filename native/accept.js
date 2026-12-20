// Offline acceptance on the actual operating system. Never emulate process.platform.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync:exec}=require('node:child_process');
const root=path.resolve(__dirname,'..');
{
 const results=[];
 for(const test of ['native/platform-test.js','editor/workspace.test.js','test/editor.test.js']){
  const output=exec(process.execPath,[test],{cwd:root,timeout:180000,encoding:'utf8'});
  results.push([test,output.trim()]);
 }
 const evidence={version:require('../package.json').version,platform:process.platform,arch:process.arch,release:os.release(),results};
 if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),JSON.stringify(evidence,null,2),{flag:'wx'});
 console.log(JSON.stringify(evidence));
}
