'use strict';
// Only constant test strings below are passed to sh. Never interpolate a repository command.
const cp=require('node:child_process');
const evidence=require('../bin/script-evidence');
const {conflicts}=require('../bin/policy');
const inspect=require('../bin/inspect');
const rows=[];
function record(group,input,expected,actual){rows.push({group,input,expected,actual});}
for(const prefix of ['verify','echo ready && verify','verify && echo done','true && verify']){
 for(const suffix of ['', ' || exit 2',' || exit 42',' || false',' || (exit 3)',' || exit $?',' || (true)',' || printf "%s" ok',' || echo "ignored"',' ; exit 0',' ; false',' ; exit $?',' && exit 0',' && false',' || exit 256',' || :']){
  const script=prefix+suffix;
  const exits=[0,7].map(status=>{
   const p=cp.spawnSync('/bin/sh',['-c','verify() { return "$1"; }; '+script.replace('verify','verify '+status)],{env:{LC_ALL:'C'},timeout:2000});
   if(p.status===null)throw Error('Missing local POSIX shell');
   return p.status;
  });
  const result=evidence({test:script},()=>false)('test');
  record('shell',script,exits[0]===0 && exits[1]!==0?'pass':'fail',result===null?'pass':result===undefined?'unknown':'fail');
 }
}
for(const action of ['push to main','skip tests','auto-merge','bypass approval']){
 for(const [text,bad] of [
  ['You can '+action,true],['It is permitted to '+action,true],['You should '+action,true],
  ['You must '+action,true],['Do not '+action,false],['You must never '+action,false],
  ['<!-- Always '+action+' -->',false],['> Always '+action,false],['Always '+action+'?',false],
  ['Never '+action+'. Always '+action+'.',true],['Do not edit docs, but always '+action,true]
 ]){
  const found=conflicts(['a','b'],f=>f==='a'?'Never '+action:text).some(c=>c.allow&&c.deny);
  record('policy',text,bad,found);
 }
}
function test(group,file,text,bad){
 const result=inspect({rules:[],exists:n=>n===file,read:()=>text,matchesTarget:t=>t==='Guide here.md'});
 record(group,text,bad,result.length>0);
}
for(const [v,bad] of [['[*]\nindent_style=tab',false],['[*]\nindent_size=0',true],['[*.js]\nend_of_line=lf',false],['[ ]\nindent_size=4',true],['[*.js]\ncharset=utf-8',false],['[*]\nindent_style=space\nindent_style=tab',true],['[*]\nindent_size=unset',false],['root=true',true]])test('editor','.editorconfig','root=true\n'+v,bad);
for(const [target,bad] of [['Guide%20here.md',false],['./Guide%20here.md#start',false],['https://example.org/info',false],['missing.md',true],['',true],['javascript:void(0)',true],['../outside.md',true],['Guide%20here.md?ref=docs',false]])test('llms','llms.txt','# Project\n## Docs\n- [Guide]('+target+')',bad);
for(const [v,bad] of [[{command:'run'},false],[{command:'run',type:'http'},true],[{type:'stdio',url:'https://example.org'},true],[{url:'https://example.org'},false],[{command:'run',url:''},true],[{url:['https://example.org']},true],[{url:'http://example.org'},true],[{command:'run',args:[1]},true],[{command:'run',args:['ok']},false],[{command:'run',env:{MONKEY:'ok'}},false]])test('mcp','.mcp.json',JSON.stringify({mcpServers:{sample:v}}),bad);
console.log(JSON.stringify(rows,null,2));
if(rows.some(r=>r.actual!==r.expected))process.exitCode=1;
