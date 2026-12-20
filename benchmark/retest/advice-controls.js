'use strict';
// Hand-written paired controls for the additional advisory checks.
const assert=require('node:assert/strict');
const clients=require('../../bin/client-review'),docs=require('../../bin/rule-docs');
function collect(file,value,known=[]){
 const source=typeof value==='string'?value:JSON.stringify(value);
 const rows=[];
 const io={read:f=>{assert.equal(f,file);return source;},
  exists:f=>f===file||known.includes(f),
  listDir:d=>file.startsWith(d+'/')?[file.slice(d.length+1).split('/')[0]]:[]};
 for(const fn of [clients,docs])fn(io,(...row)=>rows.push(row));
 assert(!JSON.stringify(rows).includes('DO_NOT_REPEAT'));
 return rows.map(row=>row[0]);
}
const hook=(command,matcher='Edit')=>({hooks:{PostToolUse:[{matcher,hooks:[{type:'command',command}]}]}});
const settings='.claude/settings.json',toml='.codex/config.toml';
const pairs=[
 [settings,hook('echo ready'),hook('echo ready',''),'client-claude-all-tools'],
 [settings,{idleCompaction:true},{idleCompaction:'true'},'client-claude-idle'],
 [settings,{prUrlTemplate:'https://example.org/view/{number}'},{prUrlTemplate:'https://example.org/view/'},'client-claude-url'],
 [settings,{sandbox:{enabled:true}},{sandbox:{enableWeakerNestedSandbox:true}},'client-claude-nested'],
 [toml,'[mcp_servers.data]\nurl = "https://example.org"','[mcp_servers.data]\nenabled = true','profile-transport'],
 [toml,'[features]\nmemories=true','[features\nmemories=true','profile-table'],
 ['AGENTS.md','## Tools\n### Build','## Tools\n#### Build','instructions-heading'],
 ['CLAUDE.md','<plan>\n</plan>','<plan>','instructions-unclosed'],
 ['CLAUDE.md','<plan>\n</plan>','</plan>','instructions-orphan'],
 ['.github/copilot-instructions.md','Apply the style guide here.','See @~/external.md','instructions-home-import'],
 ['.amp/settings.json',{'amp.mcpPermissions':[]},{'amp.mcpPermissions':[{matches:1}]},'client-amp-permissions']
];
for(const [file,good,bad,expected] of pairs){
 assert.deepEqual(collect(file,good),[]);
 assert.deepEqual(collect(file,bad),[expected]);
}
const body=hook('./scripts/check.py');
assert.deepEqual(collect(settings,body,['scripts/check.py']),[]);
assert.deepEqual(collect(settings,body),['client-claude-script']);
let malformed=0;
for(const value of [false,null,1,{},[null],{name:7},'DO_NOT_REPEAT',[]]){
 for(const file of [settings,'.claude-plugin/plugin.json','.claude-plugin/marketplace.json','.amp/settings.json']){
  collect(file,{hooks:{PreToolUse:[{hooks:[value]}]},plugins:[value],permissions:value,name:value,modelSettings:{m:value},'amp.mcpPermissions':[value]});
  malformed++;
 }
}
console.log(JSON.stringify({pairs:pairs.length+1,malformedInputsWithoutCrash:malformed}));
