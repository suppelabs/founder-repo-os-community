'use strict';
// Additional deterministic, author-written controls. No file or network IO.
const assert=require('node:assert/strict');
const clients=require('../../bin/client-review'),docs=require('../../bin/rule-docs');
function scan(file,source){
 const diagnostics=[];
 const fs={exists:f=>file===f,read:f=>{assert.equal(f,file);return source;},
 listDir:d=>file.startsWith(d+'/')?[file.substring(d.length+1).split('/')[0]]:[]};
 for(const fn of [clients,docs])fn(fs,(...r)=>diagnostics.push(r));
 assert(!JSON.stringify(diagnostics).includes('VALUE_NOT_FOR_OUTPUT'));
 return diagnostics.map(r=>r[0]);
}
const data=[
 ['.kiro/agents/local.json',{tools:['read','@local'],allowedTools:['@local/search'],prompt:'Look up local files.'},{allowedTools:['shell']},'client-agent-grant'],
 ['.kiro/hooks/check.kiro.hook',{when:{type:'fileEdited',patterns:['src/**/*.ts']},then:{type:'askAgent',prompt:'Check tests.'}},{then:{type:'askAgent'}},'client-hook-payload'],
 ['opencode.json',{permission:{bash:{'*':'ask','git status':'allow'}}},{permission:{bash:{'git status':'allow','*':'ask'}}},'client-oc-shadow'],
 ['.gemini/settings.json',{tools:{allowed:['read_file']}},{tools:{allowed:['run_shell_command']}},'client-gemini-shell'],
 ['.mcp.json',{mcpServers:{a:{command:'npx',args:['-y','@demo/server@1.2.3']}}},{mcpServers:{a:{command:'npx',args:['-y','@demo/server']}}},'client-mcp-pin']
];
let malformed=0;
for(const [file,good,change,id] of data){
 assert.deepEqual(scan(file,JSON.stringify(good)),[]);
 assert.deepEqual(scan(file,JSON.stringify({...good,...change})),[id]);
 for(const value of [null,1,false,'VALUE_NOT_FOR_OUTPUT',[],{},[null],{x:null}]){
  const keys=['mcpServers','tools','hooks','when','then','prompt','agent','mcp','provider','policies','references','permissions','permission','allowedTools','inputSchema','lsp','resources','toolAliases'];
  scan(file,JSON.stringify(Object.fromEntries(keys.map(k=>[k,value]))));
  malformed++;
 }
}
const samples=[
 ['.cursor/rules/local.mdc','globs: "**/*.js"','alwaysApply: true','doc-cursor-redundant'],
 ['.kiro/steering/rules.md','inclusion: fileMatch\nfileMatchPattern: "**/*.ts"','inclusion: fileMatch','doc-steering-missing'],
 ['.claude/agents/docs.md','tools: Read','disallowedTools: Read','doc-agent-overlap'],
 ['.windsurf/rules/docs.md','trigger: glob\nglobs: "*.md"','trigger: glob','doc-windsurf-pattern']
];
for(const [file,body,edit,id] of samples){
 const doc=s=>'---\n'+s+'\n---\nReview the documentation.';
 assert.deepEqual(scan(file,doc(body)),[]);
 assert.deepEqual(scan(file,doc(edit.includes('Apply')||edit.startsWith('disallowed')?body+'\n'+edit:edit)),[id]);
}
console.log(JSON.stringify({pairs:data.length+samples.length,malformedInputsWithoutCrash:malformed}));
