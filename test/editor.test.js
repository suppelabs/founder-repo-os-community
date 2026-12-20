'use strict';
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {diagnostics}=require('../bin/live');
const a='file:///workspace/AGENTS.md',b='file:///workspace/CLAUDE.md',p='file:///workspace/package.json';
const files=new Map([[a,'# 🐦\nNever push to main.\nRun npm run --silent qa'],[b,'Always push to main.'],[p,'{}']]);
const initial=diagnostics(files);
assert.deepEqual(initial.get(a).map(i=>i.range.start.line),[1,2]);
assert.equal(initial.get(b)[0].code,'conflict-push');
assert.equal(diagnostics(new Map([[a,files.get(a)],['file:///other/CLAUDE.md',files.get(b)]])).get(a).length,0);
const messages=[{id:1,method:'initialize'}];
for(const [uri,text] of files)messages.push({method:'textDocument/didOpen',params:{textDocument:{uri,text}}});
messages.push({method:'textDocument/didChange',params:{textDocument:{uri:p},contentChanges:[{text:'{"scripts":{"qa":"node --test"}}'}]}},
 {method:'textDocument/didClose',params:{textDocument:{uri:b}}},{method:'shutdown',id:2},{method:'exit'});
const input=messages.map(m=>{const s=JSON.stringify({jsonrpc:'2.0',...m});return 'Content-Length: '+Buffer.byteLength(s)+'\r\n\r\n'+s;}).join('');
const r=spawnSync(process.execPath,[require.resolve('../bin/language-server')],{input,timeout:5000});
assert.equal(r.status,0,r.stderr.toString());
let buf=r.stdout;
const parsed=[];
while(buf.length){
 const end=buf.indexOf('\r\n\r\n');
 assert(end>0);
 const length=Number(buf.subarray(0,end).toString().split(':')[1]);
 parsed.push(JSON.parse(buf.subarray(end+4,end+4+length)));
 buf=buf.subarray(end+4+length);
}
assert.equal(parsed[0].result.capabilities.textDocumentSync.change,1);
const reports=parsed.filter(m=>m.params?.uri===a).map(m=>m.params.diagnostics.length);
assert.deepEqual(reports,[0,1,2,1,0]);
assert.equal(parsed.at(-1).result,null);
console.log('LSP initialization, UTF-8 framing, changes, isolation, clearing and shutdown passed.');
