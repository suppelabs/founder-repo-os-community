'use strict';
// Static checks only. Never resolve resources, invoke a tool or print user values.
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const array=x=>Array.isArray(x)?x:[];
const entries=x=>object(x)?Object.entries(x):[];
const text=x=>typeof x==='string'?x:'';
const filled=x=>!!text(x).trim();
function agent(c,w){
 require('./compatibility').kiro(c,w);
 const tools=array(c.tools).filter(filled), available=new Set(tools);
 if(Array.isArray(c.tools)){
  if(!c.tools.length)w('empty','Explicitly empty tool list.','Confirm that no tools are needed.');
  if(available.size<tools.length)w('duplicate','Repeated tool entries.','Keep each tool once.');
  function missing(name){
   return filled(name)&&!(available.has('@builtin')&&!name.startsWith('@'))&&!available.has('*')&&!available.has(name)&&!available.has(name.split('/')[0]);
  }
  if(array(c.allowedTools).some(missing))w('grant','Preapproval refers to unavailable tools.','Match the tool list and its exact spelling.');
  if(entries(c.toolAliases).some(([k])=>missing(k)))w('alias','Alias targets a tool outside the list.','Check the source tool name.');
  if(c.includeMcpJson===false&&tools.some(s=>s.startsWith('@')&&!Object.hasOwn(c.mcpServers||{},s.slice(1).split('/')[0])))w('server','External tool has no local server and MCP imports are off.','Declare the server or remove the reference.');
 }
 if(c.prompt!==undefined&&typeof c.prompt!=='string')w('prompt','Prompt must be text.','Use a string or file URI.');
 if(/\b(?:api[_-]?key|token|password)\s*[:=]\s*["']?[a-z0-9_-]{14,}/i.test(text(c.prompt)))w('literal','Possible embedded credential in prompt.','Remove the value and rotate it if real.');
 if(array(c.resources).some(s=>typeof s==='string'&&!/^[a-z][\w+.-]*:\/\//i.test(s)))w('uri','Resource path has no URI scheme.','Use file:// for local files.');
 if(array(c.permissions?.rules).some(r=>!['allow','deny','ask'].includes(r?.effect)))w('permission','Unrecognized permission effect.','Check the effect against the installed CLI.');
 for(const [,group] of entries(c.hooks))for(const h of array(group)){
  if(h?.timeout!==undefined)w('timeout','Hook uses an ambiguous timeout.','Use timeout_ms and convert seconds to milliseconds.');
  if(h?.toolTypes!==undefined)w('filter','IDE toolTypes used in a CLI hook.','Use a CLI matcher.');
 }
}
function hook(c,w){
 const event=c.when?.type,action=c.then?.type;
 if(!filled(event)||!filled(action))w('shape','Missing when.type or then.type.','Use one IDE hook per file.');
 if(event==='userPrompt')w('trigger','Unexpected user prompt event.','Check whether promptSubmit is intended.');
 if(['fileCreated','fileDeleted','fileEdited'].includes(event)&&!array(c.when.patterns).some(filled))w('patterns','File event lacks a list of patterns.','Supply an array of matching globs.');
 if(['preToolUse','postToolUse'].includes(event)&&!array(c.when.patterns).length&&!array(c.when.toolTypes).length)w('scope','Tool hook has no filter.','Select the intended tools.');
 if((action==='askAgent'&&!filled(c.then.prompt))||(action==='runCommand'&&!filled(c.then.command)))w('payload','No command or prompt for this action.','Supply the matching action text.');
 if(action==='runCommand'&&/^(?:\/|[A-Za-z]:[\\/])/.test(text(c.then.command)))w('portable','Machine-specific command path.','Check availability on teammates’ systems.');
}
function mcp(c,w){
 require('./compatibility').protocol(c,w);
 if('jsonrpc' in c&&c.jsonrpc!=='2.0')w('rpc','Unexpected JSON-RPC version.','Use the string 2.0.');
 const names=new Set();
 for(const tool of ('inputSchema' in c?[c]:array(c.tools))){
  if(!object(tool))continue;
  if(!filled(tool.name))w('name','Missing tool name.','Give the tool a stable name.');
  else{
   if(!/^[a-zA-Z0-9_.-]{1,128}$/.test(tool.name))w('format','Tool name may be incompatible.','Prefer letters, numbers, dots, underscores or hyphens.');
   if(names.has(tool.name))w('repeat','Duplicate tool name.','Assign distinct tool names.');
   names.add(tool.name);
  }
  if(text(tool.description).trim().length<10)w('brief','Little or no description for tool selection.','Explain the action and side effects.');
  for(const key of ['inputSchema','outputSchema'])if((key==='inputSchema'||key in tool)&&tool[key]?.type!=='object')w(key,'Tool schema lacks an object root.','Define an object schema for the tool.');
  if(entries(tool.annotations).some(([k])=>!['title','readOnlyHint','destructiveHint','idempotentHint','openWorldHint'].includes(k)))w('hint','Nonstandard tool annotation.','Check client support for custom hints.');
 }
 if(array(c.resources).some(x=>!filled(x?.uri)||!filled(x?.name)))w('resource','Incomplete resource descriptor.','Add both a name and a URI.');
 if(array(c.prompts).some(x=>!filled(x?.name)))w('prompt','Unnamed prompt.','Supply a prompt name.');
 for(const [,s] of entries(c.mcpServers)){
  if(!object(s))continue;
  if(s.type==='sse')w('sse','Legacy SSE transport.','Check support for Streamable HTTP.');
  if(/^https?:\/\/(0\.0\.0\.0|\[::\])([:/]|$)/i.test(text(s.url)))w('wildcard','Wildcard address used as a destination.','Use a specific hostname.');
  if('alwaysLoad' in s&&typeof s.alwaysLoad!=='boolean')w('load','Non-boolean alwaysLoad.','Use true or false without quotes.');
  if(/\|\s*(?:bash|sh)\b/.test(text(s.command)))w('pipe','Shell pipeline in a server command.','Use a reviewed executable and separate arguments.');
  if(s.command==='npx'){
   const pkg=array(s.args).find(x=>filled(x)&&!x.startsWith('-'));
   if(pkg&&/^(@[\w.-]+\/)?[\w.-]+$/.test(pkg))w('pin','Server package version can change.','Pin a reviewed package version.');
  }
 }
}
function openCode(c,w){
 require('./compatibility').oc(c,w);
 for(const [key,replacement] of Object.entries({mode:'agent',tools:'permission',autoshare:'share',reference:'references'}))
  if(object(c[key])||typeof c[key]==='boolean')w(key,'Legacy '+key+' setting.','Check version support for '+replacement+'.');
 if(/^\{environment:/.test(text(c.model)))w('env','Unrecognized variable syntax.','Use {env:NAME}.');
 for(const [,a] of entries(c.agent))if(a?.mode==='subagent'&&!filled(a.description))w('description','Subagent has no routing description.','Explain when to delegate to it.');
 for(const [,a] of entries(c.agents))if(filled(a?.prompt)&&Array.isArray(a.permissions))w('mixed','Agent mixes configuration generations.','Review prompt and permissions for the same client version.');
 for(const [,p] of entries(c.provider))if(/^sk-[\w-]{12,}/.test(text(p?.options?.apiKey)))w('key','Possible embedded provider key.','Use an environment reference and rotate exposed keys.');
 for(const [,s] of entries(c.mcp)){
  if(s?.oauth?.authorization_url!==undefined)w('oauth','Custom OAuth authorization URL may be ignored.','Check discovery and supported OAuth fields.');
  if(entries(s?.headers).some(([,v])=>/\$\{\w+\}/.test(text(v))))w('header','Shell variable syntax in a header.','Use {env:NAME}.');
 }
 for(const [,s] of entries(c.mcp?.servers)){
  if(s?.pool!==undefined&&typeof s.pool!=='boolean')w('pool','Server pool flag is not boolean.','Use true or false.');
  if(s?.enabled!==undefined)w('enabled','Legacy enabled flag in nested server definition.','Verify the enablement syntax for this server format.');
 }
 for(const [,v] of entries(c.references)){
  if(typeof v==='string')w('reference-description','Reference has no description.','Add context for when to consult the reference.');
  if(/^[\w-]+$/.test(text(v)))w('relative','Ambiguous bare reference.','Prefix local references with ./');
 }
 for(const [,s] of entries(c.lsp))if(array(s?.command).length&&!array(s.extensions).length)w('extensions','No file extensions declared for LSP.','Verify built-in defaults or list the intended extensions.');
 for(const [name,value] of entries(c.permission)){
  const rules=entries(value);
  if(rules.length>1&&rules.at(-1)[0]==='*')w('shadow','A final wildcard can override earlier permission rules.','Put the default first and exceptions last.');
  if(name==='external_directory'&&rules.some(([k,v])=>v==='allow'&&['~/**','/**','*','**'].includes(k)))w('external','Broad external directory access.','Restrict access to required folders.');
  if(name==='bash'&&value?.['*']==='allow'&&rules.some(([,v])=>v==='deny'))w('deny','Shell access relies on a deny list.','Default to ask and allow only reviewed commands.');
 }
 if(array(c.policies).some(p=>!['allow','deny'].includes(p?.effect)))w('effect','Unrecognized policy effect.','Review allow and deny policies.');
 if(entries(c.command).some(([,v])=>object(v)&&!filled(v.template)))w('template','Custom command lacks a template.','Provide the command template.');
}
function gemini(c,w){
 require('./compatibility').gemini(c,w);
 if(c.general?.defaultApprovalMode==='yolo')w('approval','Unattended approval requested by project.','Use interactive approval.');
 if(array(c.tools?.allowed).includes('run_shell_command'))w('shell','Shell preapproved without restrictions.','Limit access to specific commands.');
 const core=array(c.tools?.core);
 if(core.length&&core.every(k=>/^run_shell_command\b/.test(text(k))))w('core','Only shell tools are listed.','Check access to read-only tools.');
 if(entries(c.mcpServers).some(([k])=>k.includes('_')))w('separator','Server name may collide with tool separators.','Prefer hyphens for server names.');
}
module.exports=function scan({read,exists,listDir},add){
 function check(file,kind,fn){
  if(!exists(file))return;
  const raw=read(file);
  if(!raw)return;
  let c;
  try{c=kind==='oc'?require('./compatibility').parse(raw):JSON.parse(raw);}catch{return;} // JSONC permitted by some clients
  if(!object(c))return;
  const seen=new Set();
  fn(c,(code,msg,fix)=>{
   if(seen.has(code))return;
   seen.add(code);add('client-'+kind+'-'+code,file,null,msg,fix);
  },exists);
 }
 const advice=require('./config-advice');
 check('.claude/settings.json','claude',advice.settings);
 check('.claude-plugin/plugin.json','plugin',advice.plugin);
 check('.claude-plugin/marketplace.json','market',advice.market);
 check('.amp/settings.json','amp',advice.misc);
 const toml='.codex/config.toml';
 if(exists(toml))advice.codex(read(toml),(k,msg,fix)=>add('profile-'+k,toml,null,msg,fix));
 check('.kiro/settings/mcp.json','kiro-server',require('./compatibility').servers);
 check('.mcp.json','mcp',mcp);
 check('opencode.json','oc',openCode);
 check('.gemini/settings.json','gemini',gemini);
 if(!listDir)return;
 for(const [dir,suffix,kind,fn] of [['.kiro/agents','.json','agent',agent],['.kiro/hooks','.kiro.hook','hook',hook]]){
  const files=listDir(dir).filter(x=>x.endsWith(suffix)).sort();
  for(const name of files.slice(0,40))check(dir+'/'+name,kind,fn);
  if(files.length>40)add('client-limit',dir,null,'File limit reached.','Review the remaining files manually.');
 }
};
