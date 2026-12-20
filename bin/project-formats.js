'use strict';
// Static analysis. Do not follow manifest paths or load user-provided code.
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'?v.trim():'';
const schema='https://agent-plugins.org/schemas/1.0.0/plugin.schema.json';
function plugin(c,w){
 if(!text(c.name))w('name','Missing plugin identifier.','Supply a nonempty name.');
 else if(/\.\.|^\.|\.$|[\s/\\]/.test(c.name))w('identifier','Invalid identifier segment.','Use nonempty segments without slashes or spaces.');
 if(!text(c.version)||!text(c.description))w('metadata','Incomplete distribution metadata.','Check version and description before distribution.');
 function path(p){
  if(typeof p!=='string')return;
  if(!p.startsWith('./'))w('relative','Component path lacks a local prefix.','Use a path starting with ./');
  else if(p.split(/[\\/]/).includes('..'))w('parent','Parent traversal in a component path.','Keep components inside the plugin.');
  else if(!p.split('/').some(s=>s&&s!=='.'))w('empty','Path names only the plugin root.','Specify a component.');
 }
 for(const key of ['skills','apps','mcpServers'])path(c[key]);
 if('skills' in c&&typeof c.skills!=='string')w('skills','Unexpected skills path type.','Supply a single directory path.');
 for(const h of [].concat(c.hooks??[])){
  if(typeof h==='string')path(h);
  else if(!obj(h))w('hooks','Unexpected hook component type.','Review the hook object or local path.');
 }
 const ui=c.interface;
 if(!obj(ui))return;
 for(const k of ['logo','logoDark','composerIcon'])path(ui[k]);
 if(text(ui.displayName).length>30)w('display','Long display name.','Consider a shorter public listing name.');
 for(const k of ['websiteUrl','privacyPolicyUrl','termsOfServiceUrl'])
  if(k in ui&&!/^https?:\/\/[^\s/?#]+(?:[/?#]\S*)?$/i.test(text(ui[k])))w('url','Unexpected interface URL.','Provide an absolute web address.');
 const prompts=[].concat(ui.defaultPrompt??[]);
 if(prompts.length>3)w('count','More than three default prompts.','Keep up to three suggestions.');
 if(prompts.some(p=>!text(p)))w('blank','Empty or non-text default prompt.','Provide a short suggestion.');
 if(prompts.some(p=>Array.from(text(p)).length>500))w('length','Default prompt exceeds 500 characters.','Shorten the suggestion.');
}
function workflow(c,w){
 if(!Array.isArray(c.steps))return;
 const ids=new Map();
 c.steps.forEach((s,i)=>{
  if(!text(s?.id))return;
  if(ids.has(s.id))w('duplicate','Repeated workflow step ID.','Use unique IDs and update references.');
  ids.set(s.id,i);
 });
 c.steps.forEach((s,i)=>{
  if(s?.type!=='step')return;
  if(!text(s.prompt))w('prompt','Missing step prompt.','Specify the task for this step.');
  for(const [,key] of text(s.prompt).matchAll(/\{\{\s*([\w-]+)\.output\s*\}\}/g))
   if(ids.has(key)&&ids.get(key)>=i)w('order','Output used before its step finishes.','Reference a preceding step.');
 });
}
function power(c,w){
 if(c.$schema!==schema)w('schema','Missing or unfamiliar power schema.','Check the agent plugin schema version.');
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text(c.name)))w('name','Nonstandard power name.','Use a lowercase hyphenated name.');
 if(!text(c.description))w('description','No activation description.','Explain when to use this power.');
 if(!text(c.version)||!c.author)w('metadata','Incomplete power metadata.','Review the author and version for distribution.');
 if('mcpServers' in c&&obj(c.mcpServers)&&!Object.keys(c.mcpServers).length)w('empty','Empty server configuration.','Remove the empty section or configure servers.');
 if('keywords' in c&&!Array.isArray(c.keywords))w('keywords','Invalid keyword list.','Use an array of keywords.');
}
function cursor(c,w){
 const p=c.permissions;
 if(!obj(p))return;
 for(const k of ['allow','deny'])if(k in p&&!Array.isArray(p[k]))w('list','Expected a permission list.','Use an array of permission entries.');
 if(Array.isArray(p.allow)&&p.allow.some(s=>/^(?:WebFetch\(\*\)|Mcp\(\*:\*\))$/i.test(text(s))))w('broad','Unrestricted fetch or MCP scope.','Review whether a narrower scope works.');
}
function rules(raw,w){
 for(const line of raw.split(/\r?\n/)){
  if(!/^\s*prefix_rule\s*\(.*\)\s*$/.test(line))continue;
  if(/\bdecision\s*=\s*['"]forbidden['"]/.test(line)&&! /\bjustification\s*=/.test(line))w('reason','Denied prefix without an explanation.','Add a justification for users.');
  if(/\bpattern\s*=\s*\[\s*['"](?:bash|sh|zsh|pwsh|cmd)['"]\s*\]/.test(line)&&(!/\bdecision\s*=/.test(line)||/\bdecision\s*=\s*['"]allow['"]/.test(line)))w('shell','Broad shell prefix may allow arbitrary commands.','Require confirmation or narrow the pattern.');
 }
}
function policy(raw,w){
 for(const rule of raw.split(/^\s*\[\[rule\]\]\s*$/m).slice(1))
  if(/^\s*commandPrefix\s*=/m.test(rule)&&/^\s*commandRegex\s*=/m.test(rule))w('matcher','Both prefix and regex configured in one rule.','Choose one command matcher.');
}
module.exports=({read,exists,listDir},add)=>{
 function check(file,kind,fn,plain=false){
  if(!exists(file))return;
  const seen=new Set(),raw=read(file)||'';
  function warn(id,msg,fix){
   if(!seen.has(id))add(kind+'-'+id,file,null,msg,fix);
   seen.add(id);
  }
  if(plain)return fn(raw,warn);
  let c;
  try{c=JSON.parse(raw);}catch{if(file!=='plugin.json')warn('json','Cannot read strict JSON.','Review syntax and file size.');return;}
  if(obj(c))fn(c,warn);
  else if(file!=='plugin.json')warn('object','Configuration is not an object.','Check the top-level JSON type.');
 }
 check('.codex-plugin/plugin.json','codex-plugin',plugin);
 check('plugin.json','portable-plugin',(c,w)=>{
  if(c.$schema===schema&&'homepage' in c&&!text(c.homepage))w('homepage','Unexpected homepage type.','Use a web address.');
 });
 for(const name of ['cli','cli-config'])check('.cursor/'+name+'.json','cursor-cli',cursor);
 check('.kiro/settings/permissions.yaml','kiro-policy',require('./kiro-policy'),true);
 check('.pi/mcp.json','pi-mcp',(c,w)=>{
  if(!obj(c.mcpServers))return;
  for(const server of Object.values(c.mcpServers)){
   if(!obj(server))continue;
   if(/^(?:node|npx|npm|python3?|uvx|bunx)\s+\S/.test(text(server.command)))w('argv','Arguments in the executable field.','Use a separate args list.');
   if('timeoutMs' in server)w('timeout','Unrecognized timeoutMs field.','Check timeout units before converting.');
  }
 });
 if(!listDir)return;
 for(const [dir,ext,prefix,fn] of [
  ['.kiro/workflows','.workflow.json','kiro-workflow',workflow],
  ['.kiro/powers','','kiro-power',power],
  ['.codex/rules','.rules','codex-rule',rules],
  ['.gemini/policies','.toml','gemini-policy',policy]
 ]){
  if(!exists(dir))continue;
  const names=listDir(dir).filter(n=>n.endsWith(ext)).sort();
  if(names.length>40)add(prefix+'-limit',dir,null,'File limit reached.','Check remaining entries manually.');
  for(const n of names.slice(0,40))check(dir+'/'+n+(ext?'':'/plugin.json'),prefix,fn,fn===rules||fn===policy);
 }
};
