'use strict';
// Static hints only. No shell evaluation, remote lookups or values in output.
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'?x:'';
const values=x=>obj(x)?Object.values(x):[];
function duplicateRoot(source){
 const keys=new Set();
 let depth=0;
 for(const match of source.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]:]/g)){
  const token=match[0];
  if(token==='{'||token==='[')depth++;
  else if(token==='}'||token===']')depth--;
  else if(depth===1&&token.startsWith('"')){
   let pos=match.index+token.length;
   while(/\s/.test(source.charAt(pos)))pos++;
   if(source[pos]!==':')continue;
   const key=JSON.parse(token);
   if(keys.has(key))return true;
   keys.add(key);
  }
 }
 return false;
}
function kiro(c,w,source){
 if(duplicateRoot(source))w('duplicate','Repeated top-level setting.','Keep only one value per key.');
 for(const [k,v] of Object.entries(c)){
  if(['chat','toolSearch','compaction'].includes(k)&&obj(v))w('nested','Nested settings object.','Use dotted setting names.');
  if(['mcpServers','hooks','agents'].includes(k))w('section','Separate configuration section in CLI settings.','Move it to its own configuration file.');
  if(['chat.autoCompact','chat.autocompact','chat.autoCompaction'].includes(k))w('spelling','Unrecognized compaction setting.','Check chat.disableAutoCompaction and its inverted meaning.');
  if(['chat.enableKnowledge','toolSearch.enabled','chat.disableAutoCompaction'].includes(k)&&typeof v!=='boolean')w('boolean','Expected a JSON boolean.','Use true or false without quotes.');
  if(['toolSearch.minPct','compaction.autoCompactionThreshold'].includes(k)&&(!Number.isFinite(v)||v<0||v>100))w('percent','Percentage outside 0–100 or not numeric.','Use a number from 0 to 100.');
  if(k==='toolSearch.minTokens'&&(!Number.isSafeInteger(v)||v<0))w('tokens','Invalid token count.','Use a nonnegative integer.');
  if(k==='chat.uiMode'&&!['structured','tui'].includes(v))w('mode','Unknown rendering mode.','Check the installed CLI version.');
  if(['chat.uiMode','chat.agentEngine','chat.terminalTitle'].includes(k))w('global','Global preference in workspace settings.','Move this preference to global settings.');
  if(k==='chat.diffTool')w('classic','Legacy diff preference.','Check support in the installed Kiro UI.');
 }
}
function hooks(c,w){
 for(const group of values(c.hooks)){
  if(!Array.isArray(group)){w('array','Invalid hook list.','Use an array of hook objects.');continue;}
  for(const hook of group){
   if(!obj(hook)||obj(hook.command))w('entry','Unexpected hook command structure.','Use a hook object with a supported command field.');
   if(!obj(hook))continue;
   if(hook.powershell&&!hook.bash&&!hook.command)w('platform','PowerShell-only hook may be skipped in the cloud.','Add a compatible bash or command fallback.');
   if(hook.type!=='http')continue;
   if(/^http:\/\//i.test(text(hook.url)))w('transport','Unencrypted hook endpoint.','Use HTTPS for remote requests.');
   if(values(hook.headers).some(v=>/^Bearer\s+[\w.~-]{8,}={0,2}$/i.test(text(v))))w('literal','Possible embedded bearer credential.','Use an allowed environment reference and review rotation.');
  }
 }
}
function environment(c,w){
 if('install' in c&&typeof c.install!=='string')w('type','Unexpected install command type.','Use a shell command string.');
 const s=text(c.install);
 if(/\b[A-Z_]*(?:TOKEN|PASSWORD|API_KEY|SECRET)=["']?[\w.-]{10,}/i.test(s))w('literal','Possible credential in setup command.','Use a secret reference.');
 if(/(?:^|[;&|])\s*(?:npm run|pnpm(?: run)?|yarn(?: run)?)\s+(dev|serve|start)\s*$/.test(s))w('daemon','Installation may never finish.','Move persistent processes to terminals.');
}
function extension(c,w){
 if(!text(c.version).trim()||!text(c.name).trim())w('required','Missing extension name or version.','Set both manifest fields.');
 if(/[A-Z]/.test(text(c.name)))w('case','Mixed-case extension name.','Consider a lowercase identifier for portability.');
 if(Array.isArray(c.settings)&&c.settings.some(s=>obj(s)&&/(?:TOKEN|PASSWORD|API_KEY|SECRET)$/i.test(text(s.envVar))&&s.sensitive!==true))w('sensitive','Possible secret setting without sensitive storage.','Review sensitive: true.');
 if(values(c.mcpServers).some(s=>/^(node|python3?|npx|uvx)\s+\S/.test(text(s?.command))))w('argv','Arguments embedded in the executable name.','Separate command and args.');
}
function managed(c,w){
 for(const path of ['channelsEnabled','sandbox.allowAppleEvents','autoMode.classifyAllShell','sandbox.filesystem.disabled','sandbox.network.strictAllowlist']){
  const v=path.split('.').reduce((x,k)=>x?.[k],c);
  if(v!==undefined&&typeof v!=='boolean')w(path.split('.').pop(),'Expected a boolean for '+path+'.','Use true or false without quotes.');
 }
 for(const k of ['bwrapPath','socatPath'])if(c.sandbox?.[k]!==undefined&&!text(c.sandbox[k]).trim())w('path','Invalid sandbox executable path.','Review bwrapPath and socatPath.');
 for(const [k,allowed] of Object.entries({parentSettingsBehavior:['merge','first-wins'],dialogExpiry:['60s','5m','10m','never'],feedbackDrafts:['notify','quiet','off']})){
  if(c[k]!==undefined&&!allowed.includes(c[k]))w(k,'Unexpected '+k+' value.','Check supported options: '+allowed.join(', ')+'.');
 }
 if(Array.isArray(c.modelPicker?.options)&&c.modelPicker.options.some(o=>!text(o?.model).trim()))w('model','Missing picker model.','Specify a model for each option.');
 if(values(c.managedMcpServers).some(v=>obj(v)&&v.command!==undefined))w('server','Local command in managedMcpServers.','Review the managed remote server configuration.');
}
function cascade(c,w){
 const events=['pre_read_code','post_read_code','pre_write_code','post_write_code','pre_run_command','post_run_command','pre_mcp_tool_use','post_mcp_tool_use','pre_user_prompt','post_cascade_response','post_cascade_response_with_transcript','post_setup_worktree'];
 if(!obj(c.hooks))return;
 for(const [event,hooks] of Object.entries(c.hooks)){
  if(!events.includes(event))w('event','Unrecognized Cascade event.','Verify the event against your installed version.');
  if(!Array.isArray(hooks)){w('list','Expected a hook list.','Group commands in an array.');continue;}
  for(const hook of hooks){
   const cmd=text(hook?.command).trim();
   if(!cmd&&!text(hook?.powershell).trim())w('command','Missing hook command.','Set a command or remove the empty entry.');
   if(!cmd&&text(hook?.powershell).trim())w('platform','PowerShell-only hook.','Check availability on non-Windows machines.');
   if(/^(?:bash|sh|python3?|node)\s+[\w.-]+\//.test(cmd))w('relative','Relative script path in hook.','Verify the working directory or use a portable resolved path.');
   if(/(?:^|\s)--(?:token|password|api-key)(?:=|\s+)["']?[A-Za-z0-9_+-]{10,}/i.test(cmd))w('credential','Possible embedded credential.','Remove inline credentials and review exposure.');
  }
 }
}
module.exports=({read,exists,listDir},add)=>{
 function check(file,prefix,fn){
  if(!exists(file))return;
  const seen=new Set();
  function warn(id,msg,fix){
   if(!seen.has(id))add(prefix+'-'+id,file,null,msg,fix);
   seen.add(id);
  }
  const raw=read(file);
  let c;
  try{c=JSON.parse(raw);}catch{if(prefix!=='cursor-server')warn('json','Cannot read as strict JSON.','Check file size and syntax.');return;}
  if(obj(c))fn(c,warn,raw);
  else warn('object','Expected a configuration object.','Check the top-level structure.');
 }
 for(const dir of ['etc/claude-code','Library/Application Support/ClaudeCode','Program Files/ClaudeCode'])check(dir+'/managed-settings.json','managed',managed);
 for(const dir of ['.windsurf','.devin'])check(dir+'/hooks.json','cascade',cascade);
 check('.kiro/settings/cli.json','kiro-cli',kiro);
 check('.cursor/environment.json','cursor-env',environment);
 check('.cursor/mcp.json','cursor-server',(c,w)=>{
  if(values(c.mcpServers).some(s=>obj(s)&&s.url&&s.envFile))w('transport','Local envFile on a URL transport.','Review remote header references.');
 });
 check('gemini-extension.json','gemini-extension',extension);
 if(!listDir||!exists('.github/hooks'))return;
 const names=listDir('.github/hooks').filter(n=>n.endsWith('.json')).sort();
 if(names.length>40)add('copilot-limit','.github/hooks',null,'Hook file limit reached.','Review remaining files manually.');
 for(const n of names.slice(0,40))check('.github/hooks/'+n,'copilot-hook',hooks);
};
