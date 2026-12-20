'use strict';
// Static checks. Do not construct regular expressions from user matchers.
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'?x.trim():'';
const list=x=>Array.isArray(x)?x:[];
const tools=new Set(['PreToolUse','PostToolUse','PostToolUseFailure']);
function handlers(c,kind,w){
 const cursor=kind==='cursor';
 if(cursor&&c.version!==1)w('version','Expected a version 1 Cursor hook file.','Verify the hook file version.');
 if(!obj(c.hooks))return w('groups','Hook events must be grouped by name.','Use an object of event arrays.');
 const events=cursor?'workspaceOpen workspaceClose sessionStart sessionEnd preToolUse postToolUse postToolUseFailure subagentStart subagentStop beforeShellExecution afterShellExecution beforeMCPExecution afterMCPExecution beforeReadFile afterFileEdit beforeSubmitPrompt afterAgentResponse afterAgentThought stop preCompact beforeTabFileRead afterTabFileEdit':'SessionStart SessionEnd PreToolUse PostToolUse Stop UserPromptSubmit PreCompact PostCompact PermissionRequest SubagentStart SubagentStop';
 const supported=new Set(events.split(' '));
 for(const [event,entries] of Object.entries(c.hooks)){
  if(!supported.has(event))w('event','Unrecognized event in this client.','Verify the exact event name in the installed version.');
  if(!Array.isArray(entries))w('list','Event handlers must be a list.','Group handlers in an array.');
  for(const entry of list(entries)){
   for(const h of cursor?[entry]:list(entry?.hooks)){
    if(!obj(h)){w('entry','Expected a handler object.','Check handler structure.');continue;}
    const type=h.type===undefined?'command':h.type;
    if(type==='command'&&!text(h.command))w('command','Missing executable command.','Set a command or remove the hook.');
    if(type!=='command'&&!(cursor&&type==='prompt'))w('kind','Unexpected handler type.','Verify handler support for this client.');
    if(type==='prompt'&&!text(h.prompt))w('prompt','Prompt hook has no instructions.','Add prompt text.');
    if(type==='prompt'&&h.model!==undefined&&!text(h.model))w('model','Model must be text.','Supply a model identifier.');
    if(h.timeout!==undefined&&(!Number.isFinite(h.timeout)||h.timeout<=0))w('timeout','Expected a positive numeric timeout.','Remove quotes and check the unit.');
    if(!cursor&&event==='SessionEnd'&&h.timeout>10)w('shutdown','Long timeout on session exit.','Verify the shutdown time limit before relying on completion.');
    if(h.additionalContextLimit===0)w('context','Zero additional context budget.','Check the intended context limit.');
   }
  }
 }
}
function kiro(c,w){
 if(c.when||c.then)return w('legacy','IDE event syntax in a CLI JSON file.','Review the intended hook format and extension.');
 if(c.version!=='v1')w('version','Unexpected hook file version.','Check the CLI schema version.');
 if(!Array.isArray(c.hooks))return w('list','Expected a list of hooks.','Supply a hooks array.');
 for(const h of c.hooks){
  if(!obj(h))continue;
  const event=text(h.trigger),m=text(h.matcher),cmd=text(h.action?.command),type=h.action?.type;
  if(!event||['AgentSpawn','agentSpawn'].includes(event))w('trigger','Missing or legacy trigger.','Check the client event list for a supported session event.');
  if(!['command','agent'].includes(type))w('action','Unexpected action type.','Verify command or agent action support.');
  if(type==='agent'&&event==='SessionEnd')w('late','Agent action requested during shutdown.','Move the task to an earlier event.');
  if(/(?:Bearer\s+|--token=)[a-z0-9._-]{12,}/i.test(cmd))w('literal','Possible embedded credential in command.','Use a credential reference and rotate exposed values.');
  if(h.timeout!==undefined&&!Number.isFinite(h.timeout))w('timeout','Timeout value is not numeric.','Check the timeout unit and type.');
  if(h.action?.timeout!==undefined)w('nested','Timeout nested in action.','Check the hook-level timeout setting.');
  if(h.confirm!==undefined&&!list(h.confirm?.options).length)w('choices','No confirmation choices.','Provide explicit options for the reviewer.');
  if(/\{\{\w+\}\}/.test(cmd))w('substitution','Template placeholder in shell command.','Use the supported event input format.');
  if(m.startsWith('**'))w('glob','Glob syntax at start of a regex matcher.','Use a client-supported regular expression.');
  if(m&&event==='UserPromptSubmit')w('ignored','Matcher may be ignored on prompt submission.','Check scope before relying on filtering.');
  if(tools.has(event)){
   if(['*','.*','^.*$'].includes(m))w('all','Broad tool matcher.','Scope the hook to required tools.');
   if(/^\^?(Bash|Read|Write|Edit)\$?$/.test(m))w('tool','Matcher uses another client’s tool names.','Verify the Kiro tool identifier.');
   if(m.includes('|')&&!(m.startsWith('^(')&&m.endsWith(')$')))w('partial','Alternatives may match unintended substrings.','Group alternatives and anchor the entire expression.');
  }
  if(/File/.test(event)&&['.*','^.*$'].includes(m))w('all-files','Hook matches every file.','Choose the intended file extensions.');
 }
}
module.exports=function review({read,exists,listDir},add){
 function scan(file,kind){
  if(!exists(file))return;
  let c;
  const seen=new Set();
  function w(id,cause,fix){
   if(seen.has(id))return;
   seen.add(id);add('hooks-'+kind+'-'+id,file,null,cause,fix);
  }
  try{c=JSON.parse(read(file));}catch{return w('syntax','Cannot parse hook configuration.','Check JSON syntax and file size.');}
  if(!obj(c))return w('object','Hook document is not an object.','Supply a JSON object.');
  if(kind==='kiro')kiro(c,w);else handlers(c,kind,w);
 }
 scan('.cursor/hooks.json','cursor');
 scan('.codex/hooks.json','codex');
 if(listDir){
  const files=listDir('.kiro/hooks').filter(n=>n.endsWith('.json')).sort();
  for(const n of files.slice(0,40))scan('.kiro/hooks/'+n,'kiro');
  if(files.length>40)add('hooks-cap','.kiro/hooks',null,'Hook review limit reached.','Check the remaining files manually.');
 }
};
