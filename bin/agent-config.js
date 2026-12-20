'use strict';
// Conservative checks for simple declarations only. Do not echo values.
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string'&&v.trim().length>0;
const positive=v=>Number.isSafeInteger(v)&&v>0;
const choices=s=>v=>s.split(' ').includes(v);
const codex={
 history:obj,tui:obj,skills:obj,service_tier:choices('fast flex'),
 sandbox_mode:choices('read-only workspace-write danger-full-access'),
 approval_policy:choices('on-request never'),
 model_reasoning_effort:str,
 model_reasoning_summary:choices('auto concise detailed none'),
 model_verbosity:choices('low medium high'),personality:choices('none friendly pragmatic'),
 file_opener:choices('vscode vscode-insiders windsurf cursor none'),
 web_search:choices('disabled cached indexed live'),cli_auth_credentials_store:choices('file keyring auto ephemeral'),
 approvals_reviewer:choices('user auto_review guardian_subagent'),
 mcp_oauth_credentials_store:choices('auto file keyring disabled'),
 'windows.sandbox':choices('elevated unelevated'),
 'agents.max_concurrent_threads_per_session':positive,
 model:str,model_provider:str,model_context_window:positive,model_auto_compact_token_limit:positive,
 project_doc_max_bytes:v=>Number.isSafeInteger(v)&&v>=0,
 project_doc_fallback_filenames:v=>Array.isArray(v)&&v.every(str),
 'agents.max_threads':positive,'skills.max_context_tokens':positive
};
function config(text,warn){
 let section='';
 for(const [i,row] of text.split(/\r?\n/).entries()){
  if(row.includes('"""')||row.includes("'''"))break;
  if(/^\s*\[/.test(row)){section=(row.match(/^\s*\[([\w.-]+)\]/)?.[1]||'?')+'.';continue;}
  const pair=row.match(/^\s*([\w.-]+)\s*=\s*(.*)$/);
  if(!pair)continue;
  const key=section+pair[1];
  if(!Object.hasOwn(codex,key))continue;
  const raw=pair[2].replace(/\s+#.*$/,'').trim();
  let v;
  try{v=/^'[^']*'$/.test(raw)?raw.slice(1,-1):JSON.parse(raw);}catch{continue;}
  if(obj(v)&&key==='approval_policy')continue;
  if(!codex[key](v))warn('codex-'+key,'Unexpected '+key+' value.','Check the type and supported values in the Codex config reference.',i+1);
  if(key==='sandbox_mode'&&v==='danger-full-access')warn('codex-access','Full access is enabled.','Review whether workspace access is enough.',i+1);
 }
}
function openCode(c,warn){
 if(obj(c.tui)){
  const keys=['$schema','theme','keybinds','mouse','scroll_speed','scroll_acceleration','diff_style'];
  if(Object.keys(c.tui).some(k=>!keys.includes(k)))warn('opencode-tui-key','Unrecognized interface option.','Compare the option with your installed OpenCode schema.');
  const speed=c.tui.scroll_speed;
  if(speed!=null&&!(Number.isFinite(speed)&&speed>=0.001))warn('opencode-speed','Invalid scrolling speed.','Use a number of at least 0.001.');
  if(c.tui.diff_style!==undefined&&!['auto','stacked'].includes(c.tui.diff_style))warn('opencode-diff','Unknown diff layout.','Choose auto or stacked.');
 }
 if(c.theme!==undefined)warn('opencode-theme','Interface theme in the main configuration.','Check whether your OpenCode version expects theme in tui.json.');
 const check=(key,valid,hint)=>{if(Object.hasOwn(c,key)&&!valid(c[key]))warn('opencode-'+key,'Unexpected '+key+' setting.',hint);};
 check('share',choices('manual auto disabled'),'Choose manual, auto or disabled.');
 check('logLevel',choices('DEBUG INFO WARN ERROR'),'Use DEBUG, INFO, WARN or ERROR.');
 check('autoupdate',v=>typeof v==='boolean'||v==='notify','Use a boolean or notify.');
 check('update',choices('disable notify auto'),'Use disable, notify or auto.');
 check('subagent_depth',v=>Number.isSafeInteger(v)&&v>=0,'Use a nonnegative integer.');
 if(c.compaction?.reserved!==undefined&&(!Number.isSafeInteger(c.compaction.reserved)||c.compaction.reserved<0))
  warn('opencode-budget','Invalid compaction reserve.','Use a nonnegative integer token budget.');
 check('model',v=>str(v)&&/^[^/\s]+\/\S+$/.test(v),'Use provider/model.');
 check('default_agent',str,'Name a primary agent.');
 check('agent',v=>obj(v)&&Object.values(v).every(obj),'Use a map of agent objects.');
 check('server',v=>obj(v)&&(v.port===undefined||positive(v.port)&&v.port<=65535),'Review the server object and port.');
 check('mcp',v=>obj(v)&&Object.values(v).every(obj),'Use a map of server definitions.');
 if(obj(c.mcp))for(const s of Object.values(obj(c.mcp.servers)?c.mcp.servers:c.mcp).filter(obj)){
  if(s.command!==undefined&&!s.type)warn('opencode-mcp-type','MCP command without a transport type.','Specify the local transport.');
  if(s.timeout!==undefined&&!positive(s.timeout))warn('opencode-timeout','Invalid MCP timeout.','Use a positive integer in milliseconds.');
  if(s.type==='local'&&(!Array.isArray(s.command)||!s.command.length||!s.command.every(str)))warn('opencode-command','Invalid local MCP command.','Use a nonempty array of command arguments.');
  if(s.type==='remote'&&!str(s.url))warn('opencode-url','Missing remote MCP URL.','Provide the server URL.');
 }
 if(Array.isArray(c.skills?.urls)&&c.skills.urls.some(x=>!str(x)||!/^https?:\/\/[^\s/]+/i.test(x)))warn('opencode-skills','Invalid skill source URL.','Use an absolute HTTP or HTTPS URL.');
 if(obj(c.permission)&&Object.values(c.permission).some(x=>typeof x==='string'&&!choices('allow ask deny')(x)))warn('opencode-policy','Unexpected permission action.','Use allow, ask or deny.');
 if(obj(c.lsp)&&Object.values(c.lsp).some(x=>obj(x)&&Array.isArray(x.command)&&Array.isArray(x.extensions)&&!x.extensions.length))warn('opencode-lsp','Empty extension list.','Specify which files use this language server.');
 if(Array.isArray(c.instructions)&&c.instructions.some(x=>/^https?:\/\//i.test(x)))warn('opencode-remote','Remote instructions can change independently.','Review the source or pin a local copy.');
}
function hooks(c,warn){
 if(c.hooks===undefined)return;
 if(!obj(c.hooks))return warn('hook-map','Invalid hooks structure.','Group hooks by event.');
 for(const [event,groups] of Object.entries(c.hooks)){
  if(event.startsWith('On')&&['OnBeforeTool','OnAfterTool'].includes(event))
   warn('hook-event-name','Unexpected tool event.','Use PreToolUse or PostToolUse.');
  if(!Array.isArray(groups)){warn('hook-event','Expected a hook group list.','Use an array of matchers.');continue;}
  for(const group of groups){
   if(!Array.isArray(group?.hooks)){warn('hook-group','Missing hook list.','Provide a hooks array.');continue;}
   if(group.matcher!==undefined&&typeof group.matcher!=='string')warn('hook-matcher','Invalid matcher type.','Supply a matcher string.');
   if(group.matcher!==undefined&&['Stop','UserPromptSubmit','TaskCompleted'].includes(event))
    warn('hook-unused','Matcher on an event without filtering.','Check whether this hook should run for every event.');
   for(const h of group.hooks){
    if(!str(h?.type)){warn('hook-type','Missing hook type.','Specify the hook type.');continue;}
    if(h.type==='http'&&!str(h.url))warn('hook-url','HTTP hook has no URL.','Supply the HTTP endpoint.');
    if(h.type==='command'&&h.shell!==undefined&&!['bash','powershell'].includes(h.shell))warn('hook-shell','Unexpected command shell.','Review bash or powershell support.');
    if(h.type==='command'&&typeof h.command==='string'&&/\$\{user_config\./.test(h.command))warn('hook-interpolation','Plugin option interpolated into shell text.','Use a quoted plugin option environment variable.');
    if(h.type==='http'&&obj(h.headers)){
     const allowed=new Set(Array.isArray(h.allowedEnvVars)?h.allowedEnvVars:[]);
     if(Object.values(h.headers).some(v=>typeof v==='string'&&Array.from(v.matchAll(/\$\{?([A-Za-z_]\w*)/g)).some(m=>!allowed.has(m[1]))))warn('hook-header','HTTP header references an undeclared variable.','Remove it or explicitly allow only the required variable.');
    }
    if(h.type==='mcp_tool'){
     if(!str(h.server))warn('hook-server','Missing MCP server.','Name the configured server.');
     if(!str(h.tool))warn('hook-tool','Missing MCP tool.','Name the tool to invoke.');
    }
    if(h.once!==undefined&&typeof h.once!=='boolean')warn('hook-once-type','Invalid once flag.','Use an unquoted boolean.');
    else if(h.once!==undefined)warn('hook-once','Single-use hook in project settings.','Review the scope of the once option in skill frontmatter.');
    if(h.type==='command'&&!str(h.command))warn('hook-command','Missing command.','Provide a command string.');
    if(['prompt','agent'].includes(h.type)&&!str(h.prompt))warn('hook-prompt','Missing prompt.','Provide a prompt.');
    if(h.timeout!==undefined&&!(Number.isFinite(h.timeout)&&h.timeout>0))warn('hook-timeout','Invalid timeout.','Specify a positive duration in seconds.');
    if(h.async===true&&h.type!=='command')warn('hook-async','Async flag on a non-command hook.','Review async support for this hook.');
    if(h.model!==undefined&&h.type==='command')warn('hook-model','Model on a command hook.','Remove the unused model field.');
   }
  }
 }
}
function metadata(text,agent,claude,warn,folder,codex){
 const rows=text.replace(/^\uFEFF/,'').split(/\r?\n/);
 const end=rows.indexOf('---',1);
 if(rows[0]!=='---'||end<1)return warn('meta-header','Missing or incomplete frontmatter.','Delimit metadata with two --- lines.',1);
 const fields=new Map();
 for(let i=1;i<end;i++){
  const m=rows[i].match(/^([\w-]+):\s*(.*)$/);
  if(!m){if(/^\S/.test(rows[i])&&!rows[i].startsWith('#'))return;continue;}
  const value=m[2].replace(/\s+#.*$/,'').trim();
  fields.set(m[1],{value:value.replace(/^(['"])(.*)\1$/,'$2'),raw:value,line:i+1});
 }
 const get=k=>fields.get(k)?.value;
 const flag=(k,msg,fix)=>warn('meta-'+k,msg,fix,fields.get(k)?.line||1);
 if(folder&&!agent&&!claude&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(get('name')||'')&&get('name')!==folder)
  warn('meta-folder','Skill name differs from its folder.','Match the directory and skill identifiers.',fields.get('name').line);
 if(folder&&!agent&&!claude&&get('context')==='fork'&&get('agent'))
  warn('meta-fork','Client-specific delegation in a shared skill.','Document the required client or move the delegation to a client-specific skill.',fields.get('context').line);
 if(codex&&/[<>]/.test(get('description')||''))flag('angles','Angle bracket in Codex skill description.','Describe the skill using plain text.');
 if(agent&&get('maxTurns')==='0')flag('maxTurns','Agent cannot run with zero turns.','Set a positive turn limit.');
 if(claude&&!agent&&fields.get('paths')?.raw.match(/^(?:""|'')$/))flag('paths','Empty skill path filter.','Specify a path pattern or omit paths.');
 if(agent&&get('isolation')&&!['worktree'].includes(get('isolation')))flag('isolation','Unrecognized isolation mode.','Check worktree support or omit the setting.');
 if(!get('name')&&(!claude||agent))flag('name','Missing name.','Provide a nonempty name.');
 if(!get('description'))flag('description','No description supplied.','Explain what the tool does and when to use it.');
 if(!claude&&get('name')&&(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(get('name'))||get('name').length>64))
  flag('name','Unexpected skill name.','Use up to 64 lowercase letters, digits and single internal hyphens.');
 if(!claude&&get('compatibility')?.length>500)flag('compatibility','Compatibility exceeds 500 characters.','Shorten the compatibility field.');
 if(get('description')?.length>1024)flag('description','Description exceeds 1024 characters.','Shorten the description.');
 if(!claude)return;
 if(get('effort')&&!choices('low medium high xhigh max')(get('effort')))flag('effort','Unrecognized effort level.','Check supported model effort levels.');
 if(agent){
  if(get('permissionMode')&&!choices('default acceptEdits dontAsk bypassPermissions plan auto')(get('permissionMode')))flag('permissionMode','Unrecognized permission mode.','Check agent permission modes.');
  const tools=k=>(get(k)||'').replace(/[\[\]]/g,'').split(',').map(x=>x.trim()).filter(Boolean);
  if(tools('tools').some(x=>tools('disallowedTools').includes(x)))flag('tools','Tool listed as both available and denied.','Resolve duplicate tool decisions.');
  if(get('permissionMode')==='bypassPermissions')flag('permissionMode','Permission prompts bypassed.','Review the agent permission mode.');
  if(get('memory')&&!['user','project','local'].includes(get('memory')))flag('memory','Unknown memory scope.','Choose user, project or local.');
 }else{
  if(get('shell')&&!choices('bash powershell')(get('shell')))flag('shell','Unknown skill shell.','Choose bash or powershell.');
  for(const k of ['disable-model-invocation','user-invocable'])if(fields.has(k)&&!/^(true|false|yes|no|on|off)$/i.test(get(k)))flag(k,'Invalid boolean flag.','Use true or false without quotes.');
  if(get('context')&&get('context')!=='fork')flag('context','Unexpected skill context.','Use fork or omit context.');
  if(get('agent')&&get('context')!=='fork')flag('agent','Agent specified without fork context.','Use context: fork for delegation.');
 }
}
function assistant(c,warn,kiro){
 if(kiro){
  if(!str(c.name))warn('kiro-name','Agent name is missing.','Provide a name for Kiro CLI 2.x.');
  for(const key of ['tools','allowedTools','resources'])
   if(c[key]!==undefined&&!Array.isArray(c[key]))warn('kiro-'+key,'Invalid '+key+' field.','Provide an array.');
  if(Array.isArray(c.allowedTools)&&c.allowedTools.includes('*'))warn('kiro-auto','All tools preapproved.','Check whether each tool needs automatic approval.');
  if(Array.isArray(c.resources)&&c.resources.includes('file://**'))warn('kiro-glob','All project files selected.','Specify only the files needed by the agent.');
 }else{
  if(c.experimental?.memoryManager!==undefined)warn('gemini-memory','Legacy memory setting present.','Check compatibility with your Gemini CLI version.');
  if(c.tools?.exclude!==undefined)warn('gemini-exclude','Legacy tool exclusion list.','Review current Gemini CLI policies before migration.');
  for(const key of ['BeforeTool','AfterTool']){
   if(Array.isArray(c.hooks?.[key]))for(const group of c.hooks[key]){
    if(['*','.*'].includes(group?.matcher))warn('gemini-all','Hook matches every tool.','Review whether a narrower matcher is appropriate.');
    if(Array.isArray(group?.hooks)&&group.hooks.some(x=>Number.isFinite(x?.timeout)&&x.timeout>0&&x.timeout<100))
     warn('gemini-timeout','Very short timeout in milliseconds.','Check whether the intended duration was in seconds.');
   }
  }
 }
 if(obj(c.mcpServers))for(const server of Object.values(c.mcpServers)){
  if(!obj(server)||['command','url','httpUrl'].filter(k=>str(server[k])).length!==1)
   warn('agent-transport','Missing or ambiguous MCP transport.','Specify a single local command or remote URL.');
  if(server?.trust===true)warn('agent-trust','MCP trust enabled.','Review which tools may skip confirmation.');
  if(server?.args!==undefined&&!Array.isArray(server.args))warn('agent-args','Invalid MCP arguments.','Use an array of arguments.');
 }
}
module.exports=function inspect({read,exists,listDir},add){
 const reporter=file=>(id,msg,fix,line=null)=>add(id,file,line,msg,fix);
 const toml='.codex/config.toml';
 if(exists(toml))config(read(toml),reporter(toml));
 const agents=(listDir?.('.kiro/agents')||[]).filter(n=>n.endsWith('.json')).sort();
 if(agents.length>40)add('kiro-limit','.kiro/agents',null,'Agent scan limit reached.','Review remaining definitions separately.');
 for(const file of ['opencode.json','.claude/settings.json','.gemini/settings.json',...agents.slice(0,40).map(n=>'.kiro/agents/'+n)]){
  if(!exists(file))continue;
  const warn=reporter(file);
  let c;
  const kind=file.startsWith('.kiro/')?'kiro':file.startsWith('.gemini/')?'gemini':file.startsWith('.claude/')?'claude':'opencode';
  try{c=kind==='opencode'?require('./compatibility').parse(read(file)):JSON.parse(read(file));}catch{if(kind!=='claude')warn(kind+'-json','Cannot read strict JSON.','Check file size and JSON syntax.');continue;}
  if(!obj(c)){if(kind!=='claude')warn(kind+'-object','Invalid configuration root.','Use a JSON object.');continue;}
  if(kind==='claude')require('./plugin-review').settings(c,warn);
  if(kind==='gemini'||kind==='kiro')assistant(c,warn,kind==='kiro');
  else (kind==='opencode'?openCode:hooks)(c,warn);
 }
 let budget=100;
 for(const dir of ['.claude/agents','skills','.agents/skills','.claude/skills','.codex/skills','.opencode/skills','.github/skills','.cursor/skills','.windsurf/skills','.kiro/skills','.cline/skills','.amp/skills']){
  const agent=dir==='.claude/agents';
  for(const name of (listDir?.(dir)||[]).sort()){
   if(agent&&!name.endsWith('.md'))continue;
   if(--budget<0)return add('meta-limit',dir,null,'Metadata scan limit reached.','Review remaining entries separately.');
   const file=dir+'/'+name+(agent?'':'/SKILL.md');
   if(exists(file))metadata(read(file),agent,dir.startsWith('.claude/'),reporter(file),name,dir==='.codex/skills');
  }
 }
};
