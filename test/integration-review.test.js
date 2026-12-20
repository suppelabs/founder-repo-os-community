'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const review=require('../bin/integration-review');
const files=require('../bin/files');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'frc-local-pairs-'));
let count=0;
function evaluate(data){
 const dir=fs.mkdtempSync(path.join(tmp,'case-'));
 for(const [name,value] of Object.entries(data)){
  const p=path.join(dir,name);
  fs.mkdirSync(path.dirname(p),{recursive:true});
  if(typeof value==='number'){fs.writeFileSync(p,'');fs.truncateSync(p,value);}
  else fs.writeFileSync(p,typeof value==='string'?value:JSON.stringify(value));
 }
 const result=[];
 review(files(dir,true),(...args)=>result.push(args));
 assert(!JSON.stringify(result).includes('DO_NOT_DISCLOSE'));
 return result.map(r=>r[0]);
}
function pair(id,p,bad,good,other={}){
 for(const [value,expected] of [[bad,true],[good,false]]){
  const found=evaluate({...other,[p]:value});
  assert.equal(found.includes('integration-'+id),expected,id+' '+JSON.stringify(found));
 }
 count++;
}
try{
 pair('upload','docs.bin',30*1024*1024,30*1024*1024-1,{'SKILL.md':'x'});
 pair('oc-size','AGENTS.md',524289,524288,{'opencode.json':{}});
 pair('claude-lines','CLAUDE.md','guide\n'.repeat(201),'guide\n'.repeat(200));
 pair('cursor-lines','.cursor/rules/api.mdc','rule\n'.repeat(501),'rule\n'.repeat(500));
 pair('kiro-budget','AGENTS.md','x'.repeat(50001),'x'.repeat(50000));
 pair('review-size','REVIEW.md','x'.repeat(131073),'x'.repeat(131072));
 pair('oc-fallback','.agnix.toml','[tool_versions]\nopencode="2.2.9"','[tool_versions]\nopencode="2.3.1"',{'opencode.json':{},'CLAUDE.md':'# Guide'});
 pair('managed','.claude/settings.json',{autoMode:{}},{});
 pair('allowlist','.cursor/permissions.json',{mcpAllowlist:['issues']},{mcpAllowlist:['issues:read']});
 pair('hook-root','.cursor/hooks.json',{hooks:{afterFileEdit:[{command:'./hooks/lint.js'}]}},{hooks:{afterFileEdit:[{command:'.cursor/hooks/lint.js'}]}},{'.cursor/hooks/lint.js':'throw Error("must not run")'});
 pair('import','CLAUDE.md','Read @docs/events.md','\x60\x60\x60\n@docs/events.md\n\x60\x60\x60');
 pair('transport','.agents/mcp_config.json',{mcpServers:{x:{type:'sse'}}},{mcpServers:{x:{serverUrl:'https://example.org'}}});
 pair('extra','sample.mcp.json',{inputSchema:{type:'object'}},{inputSchema:{type:'object',additionalProperties:false}});
 pair('credential','AGENTS.md','token = DO_NOT_DISCLOSE_123456789','token = $EXAMPLE');
 pair('loop','.kiro/workflows/run.workflow.json',{steps:[{type:'repeat',stopCondition:{fileCheck:{path:'report.json'}},steps:[]}]},{steps:[{type:'repeat',stopCondition:{fileCheck:{path:'report.json'}},steps:[{output:'report.json'}]}]});
 pair('oc-count','opencode.json',{mcp:{servers:Array.from({length:9},()=>({})).reduce((acc,v,i)=>({...acc,[i]:v}),{})}},{mcp:{servers:{}}});
 const dir=fs.mkdtempSync(path.join(tmp,'links-'));
 fs.writeFileSync(path.join(tmp,'outside'),'DO_NOT_DISCLOSE');
 assert.equal(files(dir).fileSize('../outside'),null);
 if(process.platform!=='win32'){
  fs.symlinkSync(path.join(tmp,'outside'),path.join(dir,'linked'));
  assert.equal(files(dir).fileSize('linked'),null);
 }
 console.log(count+' paired integration tests passed. File metadata boundaries verified.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
