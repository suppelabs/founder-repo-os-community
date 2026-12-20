'use strict';
// Static checks of project-local files only. Avoid loading plugins, contacting
// providers or copying configuration values into diagnostics.
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'?x.trim():'';
const values=x=>object(x)?Object.values(x):[];
function servers(c,w,pi){
 if(!object(c.mcpServers))return w('map','Expected a server map.','Use named entries under mcpServers.');
 const names=new Set();
 for(const [key,s] of Object.entries(c.mcpServers)){
  if(!object(s)||(!text(s.command)&&!text(s.url)&&!text(s.serverUrl)))
   w('endpoint','Server has no usable command or address.','Check the local command or remote endpoint.');
  if(!pi)continue;
  const name=key.replace(/-/g,'_');
  if(names.has(name))w('collision','Server identifiers collide after normalization.','Choose distinct names even after replacing hyphens with underscores.');
  names.add(name);
  if(object(s)&&typeof s.oauth==='number')w('oauth','Numeric OAuth configuration.','Review the authentication object.');
 }
}
function pi(dir,json,each,warn){
 if(dir==='.pi')json(dir+'/mcp.json','pi-project',(c,w)=>{
  if(values(c.mcpServers).some(s=>s?.auth?.provider!==undefined))w('auth','Project MCP selects a global login provider.','Review authentication in global Pi settings.');
 });
 json(dir+'/settings.json','pi-settings',(c,w)=>{
  if('defaultThinkingLevel' in c&&!['off','minimal','low','medium','high','xhigh'].includes(c.defaultThinkingLevel))
   w('level','Unrecognized thinking level.','Check the level supported by this Pi version.');
 });
 json(dir+'/keybindings.json','pi-key',(c,w)=>{
  if(dir==='.pi')w('scope','Project keybindings may be ignored.','Check the Pi agent directory.');
  if(values(c).some(v=>typeof v==='number'))w('binding','Numeric key binding.','Use key names or a key sequence.');
 });
 json(dir+'/models.json','pi-model',(c,w)=>{
  for(const p of values(c.providers)){
   if(!object(p)||!Object.keys(p).length)w('empty','Provider has no configuration.','Check the provider settings.');
   if(Array.isArray(p?.models)&&p.models.some(m=>!text(m?.id)))w('id','Model is missing its identifier.','Supply an id for each model.');
  }
 });
 json(dir+'/mcp.json','pi-server',(c,w)=>servers(c,w,true));
 each(dir+'/themes','.json',file=>json(file,'pi-theme',(c,w)=>{
  if(!object(c.colors))return w('map','Missing color map.','Define colors as an object.');
  for(const v of values(c.colors)){
   if(typeof v==='string'&&v&&!v.startsWith('#')&&!Object.hasOwn(c.vars||{},v))
    w('reference','Color variable is not defined.','Check the name against vars.');
  }
 }));
 each(dir+'/prompts','.md',file=>warn(file,'pi-prompt','prompt'));
}
function antigravity(dir,json,each,md){
 json(dir+'/settings.json','agy-settings',(c,w)=>{
  if(values(c.customModelsConfig?.customModels).some(m=>m?.toolFormatterType!==undefined&&typeof m.toolFormatterType!=='string'))w('formatter','Invalid tool formatter type.','Use a supported formatter name.');
  if(c.hooks!==undefined||c.mcpServers!==undefined)w('scope','Hooks or MCP servers in Antigravity settings.','Review the dedicated configuration files.');
  if(typeof c.model==='number')w('model','Numeric model selector.','Review the documented model type.');
  if(Array.isArray(c.permissions?.allow)&&c.permissions.allow.some(x=>/^Shell\(\*\)$/.test(text(x))))
   w('resource','Shell wildcard resource may be ignored.','Check the permission resource syntax for this client.');
 });
 json(dir+'/keybindings.json','agy-key',(c,w)=>{
  if(values(c).some(v=>typeof v==='number'))w('binding','Numeric binding value.','Check the key sequence format.');
 });
 json(dir+'/mcp_config.json','agy-server',(c,w)=>servers(c,w,false));
 json(dir+'/hooks.json','agy-hook',(c,w)=>{
  if(!object(c.hooks))return w('map','Hook map is missing or malformed.','Use named hook groups.');
  if(Object.keys(c.hooks).some(k=>!['PreToolUse','PostToolUse','SessionStart','SessionEnd','UserPromptSubmit','Stop','Notification','PreCompact','SubagentStart','SubagentStop','PostToolUseFailure','PermissionRequest'].includes(k)))
   w('event','Hook event outside the reviewed set.','Verify event support in your installed version.');
 });
 each(dir+'/agents','.md',f=>md(f,'agy-agent','agent'));
 each(dir+'/rules','.md',f=>md(f,'agy-rule','rule'));
}
function grok(raw,w){
 let section='';
 for(const line of raw.split(/\r?\n/)){
  const group=line.match(/^\s*\[\[?([\w.-]+)\]\]?\s*(?:#.*)?$/);
  if(group){section=group[1];continue;}
  const pair=line.match(/^\s*([\w.-]+)\s*=\s*(.+)$/);
  if(!pair)continue;
  const [,key,value]=pair;
  if(value.trim()==='['&&!raw.includes(']'))w('array','Unclosed TOML array.','Check the closing bracket.');
  if((section==='ui'&&['simple_mode','vim_mode'].includes(key))||(section==='memory_v2'&&key==='compact_index_enabled'))w('retired','Legacy Grok setting.','Check whether the installed version still supports this option.');
  if(section==='ui'&&key==='disable_bypass_permissions_mode')w('lock','Policy lock in project configuration.','Ask the administrator to verify the system policy.');
  if(section==='version_overrides'&&['minimum_version','maximum_version'].includes(key)&&!/^["']\d+\.\d+\.\d+["']\s*(?:#.*)?$/.test(value))w('version','Invalid version bound.','Use a complete quoted major.minor.patch version.');
  if(!section&&key==='model'){
   w('scope','Model override in project configuration.','Check whether this setting requires user scope.');
   if(/^\d/.test(value))w('model','Numeric model selector.','Use a supported model name.');
  }
  if(section.startsWith('mcp_servers.')&&key==='command'&&/^\d/.test(value))w('command','Numeric server command.','Use an executable name.');
  if(section==='hooks'){
   if(!['PreToolUse','PostToolUse','SessionStart','SessionEnd','UserPromptSubmit','Stop','Notification','PreCompact','SubagentStart','SubagentStop','PostToolUseFailure','PermissionRequest'].includes(key))
    w('event','Hook event outside the reviewed set.','Check event support in this client version.');
   if(/^\d/.test(value))w('handler','Numeric hook handler.','Review the list of hook handlers.');
  }
  if(section.startsWith('hooks.')&&key==='matcher'&&/^["'][^"'\]]*\[[^"'\]]*["']/.test(value))
   w('matcher','Possible unclosed character class in hook matcher.','Check bracket escaping.');
 }
}
function workflow(raw,w){
 const source=raw.trimStart();
 const i=source.indexOf('/**'),end=source.indexOf('*/',i+3);
 if(i<0||end<0)return;
 const header=source.slice(i+3,end).split(/\r?\n/).map(s=>s.trim().replace(/^\*\s*/,''));
 const start=header.indexOf('---'),stop=header.indexOf('---',start+1);
 if(start<0||stop<0)return;
 if(i>0)w('placement','Workflow metadata follows other content.','Move the metadata comment to the start.');
 const phases=new Set();
 for(const line of header.slice(start+1,stop)){
  if(/^name:\s*[\w-]+\s*$/.test(line)&&/[A-Z_]/.test(line))w('name','Uppercase or underscore in workflow name.','Use lowercase words separated by hyphens.');
  if(/^model:/.test(line))w('field','Model selection in workflow metadata.','Check which fields the workflow loader accepts.');
  if(!line.startsWith('phase:'))continue;
  const title=line.slice(6).split(' -- ')[0].trim();
  if(title&&phases.has(title))w('phase','Repeated phase title.','Choose a distinct name for each phase.');
  phases.add(title);
 }
}
function reviewRules(raw,w){
 // Conservative checks of simple YAML lines only. No evaluation of tags.
 const rows=raw.split(/\r?\n/);
 let group='';
 for(const line of rows){
  if(/^\S/.test(line)&&!line.startsWith('#'))group=line.trim();
  const field=line.match(/^\s+(?:-\s+)?([\w-]+):\s*(.*?)\s*$/);
  if(!field)continue;
  const [,key,value]=field;
  if(group==='default-rule:'&&key==='confidence-threshold'&&/^-?\d+(?:\.\d+)?$/.test(value)&&(+value<1||+value>10))
   w('confidence','Threshold outside the 1–10 scale.','Use a supported review confidence threshold.');
  if(group!=='custom-rules:')continue;
  if(key==='id'&&/^[\w-]+\s+[\w -]+$/.test(value))w('id','Whitespace in a review rule identifier.','Use a stable hyphenated ID.');
  if(key==='file_patterns')w('field','Unexpected file_patterns spelling.','Use file-patterns.');
  if(key!=='file-patterns'||!value.startsWith('['))continue;
  if(!value.includes(']')&&!raw.includes(']'))w('list','Unclosed file pattern list.','Check the closing bracket.');
  if(/^\[\s*(?:(?:'[^']*'|"[^"]*")\s*,\s*)*(?:'[^']*'|"[^"]*")\s*\]$/.test(value)&&
     (value.match(/'[^']*'|"[^"]*"/g)||[]).length>20)
   w('patterns','Over 20 file patterns in one rule.','Split the rule or combine patterns.');
 }
}
module.exports=({read,exists,listDir},add)=>{
 let budget=96;
 function check(file,kind,fn){
  if(!exists(file))return;
  if(--budget<0){
   if(budget===-1)add('profiles-cap',file,null,'Client file limit reached.','Review remaining files manually.');
   return;
  }
  const seen=new Set();
  fn(read(file)||'',(code,cause,fix)=>{
   if(!seen.has(code))add(kind+'-'+code,file,null,cause,fix);
   seen.add(code);
  });
 }
 function each(dir,ext,fn){
  if(!listDir||!exists(dir))return;
  for(const name of listDir(dir).sort()){
   if(budget<0)return;
   if(name.endsWith(ext))fn(dir+'/'+name);
  }
 }
 function json(file,kind,fn){
  check(file,kind,(raw,w)=>{
   let c;
   try{c=JSON.parse(raw);}catch{
    if(file!=='package.json')w('json','File could not be parsed as strict JSON.','Review syntax and file size.');
    return;
   }
   if(object(c))fn(c,w);
  });
 }
 function md(file,kind,type){
  check(file,kind,(raw,w)=>{
   const parts=raw.replace(/^\uFEFF/,'').split(/^---[ \t]*\r?$/m,3);
   if(type==='prompt'&&!raw.startsWith('---'))return;
   if(parts.length<3||parts[0].trim()||/^\w[\w-]*:[ \t]*\[[ \t]*$/m.test(parts[1])&&!parts[1].includes(']'))
    return w('header','Missing or incomplete metadata.','Review YAML delimiters and list syntax.');
   const header=parts[1];
   if(type==='agent'&&!/^description:[ \t]*\S/m.test(header))w('description','No agent description.','Explain when to use the agent.');
   if(type==='prompt'&&/^description:[ \t]*\d+[ \t]*$/m.test(header))w('description','Numeric prompt description.','Use descriptive text.');
   if(type==='rule'){
    const trigger=header.match(/^trigger:[ \t]*["']?([\w-]+)/m)?.[1];
    if(trigger&&!['always_on','glob','manual','model_decision'].includes(trigger))w('trigger','Unrecognized activation mode.','Check the supported triggers.');
    if(trigger==='glob'&&!/^globs?:[ \t]*\S/m.test(header))w('glob','Glob activation without a pattern.','Specify the file pattern.');
    if(raw.length>24000)w('size','Rule may be truncated.','Split long instructions into focused files.');
   }
   if(type==='skill'){
    if(/^allowed-tools:/m.test(header))w('tools','Tool list may not be enforced by Grok.','Review permissions in the host.');
    if(/^disable-model-invocation:[ \t]*["']true["']/m.test(header))w('boolean','Quoted boolean in skill metadata.','Use a literal boolean.');
   }
  });
 }
 if(exists('.pi'))for(const dir of ['.pi','.pi/agent'])pi(dir,json,each,md);
 json('package.json','pi-package',(c,w)=>{
  if(!object(c.pi))return;
  for(const key of ['skills','extensions','prompts','themes'])
   if(key in c.pi&&(!Array.isArray(c.pi[key])||c.pi[key].some(p=>!text(p))))w('paths','Pi resources should be path lists.','Check package resource arrays.');
  if(c.dependencies?.['@mariozechner/pi-coding-agent'])w('host','Host library in runtime dependencies.','Review whether a peer dependency is appropriate.');
 });
 for(const dir of ['.agents','.agent','.gemini/antigravity-cli'])if(exists(dir))antigravity(dir,json,each,md);
 json('.antigravity-plugin/plugin.json','agy-plugin',(c,w)=>{
  if(!text(c.name))w('name','Invalid plugin name.','Use a nonempty string.');
  const known=new Set('name version description author homepage repository license keywords skills agents commands hooks mcpServers lspServers $schema'.split(' '));
  if(Object.keys(c).some(k=>!known.has(k)))w('details','Metadata outside the reviewed plugin fields.','Check CLI installation support for additional fields.');
 });
 check('REVIEW_RULES.yaml','kiro-review',reviewRules);
 each('.grok/workflows','.js',file=>check(file,'grok-workflow',workflow));
 check('.grok/config.toml','grok',grok);
 json('.agents/rules.json','agy-registry',(c,w)=>{
  if(c.entries!==undefined&&(!Array.isArray(c.entries)||c.entries.some(e=>!text(e?.path))))w('path','Invalid rule registry entry.','Provide a path for every entry.');
 });
 each('.grok/roles','.toml',file=>check(file,'grok-role',(raw,w)=>{
  if(/^\s*description\s*=\s*\d/m.test(raw))w('description','Numeric role description.','Describe the role in quoted text.');
 }));
 each('.grok/hooks','.json',file=>json(file,'grok-hook',(c,w)=>{
  for(const [event,groups] of Object.entries(object(c.hooks)?c.hooks:{})){
   if(['posttooluse','stop','sessionstart','sessionend'].includes(event.toLowerCase().replace(/[-_]/g,''))&&Array.isArray(groups)&&groups.some(g=>Array.isArray(g?.hooks)&&g.hooks.some(h=>h?.failClosed===true)))w('gate','failClosed on a non-gating event.','Review PreToolUse or UserPromptSubmit for blocking behavior.');
  }
 }));
 if(exists('.grok-plugin/plugin.json'))each('agents','.md',file=>check(file,'grok-plugin-agent',(raw,w)=>{
  const header=raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if(header&&/^(?:hooks|mcpServers):/m.test(header[1]))w('fields','Restricted fields in plugin agent.','Review hooks and mcpServers outside plugin agent metadata.');
 }));
 json('.claude-plugin/plugin.json','plugin-layout',(c,w)=>{
  for(const folder of ['commands','agents','skills']){
   if(exists('.claude-plugin/'+folder))w('nested','Component inside the manifest directory.','Place component folders next to .claude-plugin.');
   if(text(c[folder])&&exists(folder)&&!['./'+folder,folder].includes(c[folder]))w('shadow','Custom component path and default folder coexist.','Verify the manifest includes the intended components.');
  }
  if(values(c.lspServers).some(v=>object(v)&&(!text(v.command)||!object(v.extensionToLanguage))))w('lsp','Incomplete language server definition.','Review command and extensionToLanguage.');
 });
 json('plugin.json','plugin-root',(c,w)=>{
  if(/^https:\/\/agent-plugins\.org\/schemas\/2\./.test(text(c.$schema)))w('schema','Agent plugin uses schema version 2.','Verify schema compatibility with your Codex version.');
 });
 check('etc/codex/requirements.toml','codex-policy',(raw,w)=>{
  for(const line of raw.split(/\r?\n/)){
   if(/^\s*allowed_sandbox_mode\s*=/.test(line))w('spelling','Singular sandbox mode setting.','Check allowed_sandbox_modes.');
   if(/^\s*allowed_sandbox_modes\s*=\s*\[[a-z]+$/i.test(line))w('array','Malformed sandbox mode array.','Quote the modes and close the list.');
  }
 });
 if(exists('.cursor'))check('CLAUDE.md','cursor',(raw,w)=>{
  if(/^@[\w./-]+\.md\s*$/m.test(raw))w('imports','Claude imports may not be read by Cursor.','Put shared rules in a file both tools load.');
 });
 check('REVIEW.md','review',(raw,w)=>{
  const links=raw.match(/^[ \t]*[-*]?\s*\[[^\]\n]*\]\((?![a-z]+:|#)[^\s)]+\)/gim);
  if(links&&links.length>64)w('links','More than 64 local review links.','Reduce the link count before enabling Claude review.');
 });

 check('.grok/sandbox.toml','grok-sandbox',(raw,w)=>{
  if(/^\s*\[profiles\.(?:off|workspace|read-only|strict|devbox)\]\s*(?:#.*)?$/m.test(raw))w('builtin','Built-in Grok profile redefined.','Use a distinct profile name.');
  if(/^\s*profiles\s*=\s*(?:\d|true|false)/.test(raw))w('map','Invalid profiles table.','Define each profile in a named table.');
 });
 each('.cursor/rules','.md',file=>check(file,'cursor',(raw,w)=>{
  if(raw.trim())w('plain','Plain Markdown in Cursor rules.','Check whether this rule should use the .mdc extension.');
 }));
 each('.windsurf/rules','.md',file=>check(file,'windsurf',(raw,w)=>{
  if(raw.length>12000&&Array.from(raw).length>12000)w('size','Windsurf rule exceeds 12,000 characters.','Split it into smaller focused rules.');
 }));
 if(exists('README.md'))check('CLAUDE.md','claude',(raw,w)=>{
  if(raw.trim().length>=100&&raw.trim()===read('README.md').trim())w('copy','Identical README and Claude instructions.','Reference the README and document only agent-specific details here.');
 });
 if(exists('CLAUDE.local.md')&&exists('.git')&&!read('.gitignore').trim())add('claude-local','CLAUDE.local.md',null,'Personal instructions without a root ignore rule.','Verify the effective rule with git check-ignore before committing.');

 each('.grok/agents','.md',f=>md(f,'grok-agent','agent'));
 each('.grok/skills','',dir=>md(dir+'/SKILL.md','grok-skill','skill'));
 json('.grok-plugin/plugin.json','grok-plugin',(c,w)=>{
  if(!text(c.name))w('name','Invalid plugin name.','Use a nonempty string.');
  for(const k of ['skills','commands','agents','hooks'])
   if([].concat(c[k]||[]).some(v=>text(v).split(/[\\/]/).includes('..')))w('parent','Parent traversal in a component path.','Keep components inside the plugin.');
 });
};
