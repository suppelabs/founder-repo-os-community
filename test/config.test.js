'use strict';
const assert=require('node:assert/strict');
const inspect=require('../bin/inspect');
const history=require('../bin/history');
const dir=require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'frc-config-'));
const check=text=>inspect({rules:[],exists:n=>n==='.vscode/mcp.json',read:()=>text});
const input=name=>'// servers\n{\n"notes":"'+name+'",\n"servers": { /* A */\n "'+name+'":{"url":"https://example.org/a//b","args":[1]}\n}}';
try{
 const original=check(input('first'));
 assert.equal(original.length,1);
 assert.equal(original[0].line,5);
 assert.equal(original[0].id,'mcp-args');
 assert(!JSON.stringify(original).includes('first'));
 assert.equal(check('/* unclosed')[0].id,'mcp-json');
 const options={root:dir,score:50,tools:[],diagnostics:original};
 history({...options,snapshot:'before.json'});
 const compare=diagnostics=>history({...options,diagnostics,baseline:'before.json'});
 assert.equal(compare(check('\n\n'+input('first'))).added.length,0);
 assert.equal(compare(check(input('second'))).added.length,1);
 assert.equal(compare(check(input('second'))).resolved.length,1);
 assert(!require('node:fs').readFileSync(dir+'/before.json','utf8').includes('first'));
 console.log('Config locations, comment parsing and server-specific deltas passed.');
}finally{require('node:fs').rmSync(dir,{recursive:true,force:true});}
