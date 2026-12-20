'use strict';
// Flat Markdown patterns only. Do not follow imports or run inline snippets.
const unsupported={
 '.cline':['context','agent'],'.codex':['hooks','context'],'.cursor':['model','context'],
 '.github':['agent','context'],'.kiro':['model','version'],'.opencode':['argument-hint'],
 '.windsurf':['user-invocable']
};
const tools=new Set('Read Write Edit MultiEdit Glob Grep Bash PowerShell WebFetch WebSearch Agent Task TodoWrite Skill NotebookEdit LSP AskUserQuestion ExitPlanMode EnterPlanMode TaskCreate TaskUpdate TaskGet TaskList TaskStop TaskOutput ToolSearch EnterWorktree ExitWorktree SendMessage TeamCreate TeamDelete CronCreate CronList CronDelete'.split(' '));
function meta(file,kind,fields,body,source,w){
 const front=source.split(/^---[ \t]*\r?$/m)[1]||'';
 const f=fields,host=file.split('/')[0],desc=f.description||'',name=f.name||'';
 const claude=host==='.claude';
 const skill=file.endsWith('/SKILL.md');
 if(skill){
  for(const key of unsupported[host]||[])if(key in f)w('portability','Client-specific field in a different skill format.','Verify the target client supports '+key+'.');
  if('compatibility' in f&&(!f.compatibility||f.compatibility.length>500))w('compatibility','Compatibility text outside the recommended range.','Use 1–500 characters or omit it.');
  if(/^helps? (?:with|you)\b/i.test(desc)&&desc.length<45)w('trigger','Generic skill description.','Give a concrete task and a trigger.');
  if(!body.trim()&&host==='.cline')w('body','No instructions after the metadata.','Describe the steps the skill should perform.');
  if(host==='.github'&&/^shell$/i.test(f['allowed-tools']||''))w('shell','Generic shell permission in a Copilot skill.','Verify the supported tool scope.');
  if(/^metadata:\s*\n[ \t]+[\w-]+:[ \t]+(?:\d+|true|false)\s*$/m.test(front))w('metadata','Non-string skill metadata.','Quote numeric and boolean metadata values.');
 }
 if(kind==='windsurf')require('./guidance').prose(body,w);
 if(kind==='agent'&&('priority' in f||'allowedTools' in f))w('field','Potentially ignored agent field.','Check supported fields and tool scope.');
 if(kind==='gemini'){
  if('mcp_servers' in f&&/^\s+type:\s*basic-auth\s*$/m.test(front))w('method','Unexpected basic authentication type for an agent server.','Check the supported authentication providers.');
  if(f.kind!=='remote'&&!('tools' in f))w('inherit','No explicit tool selection.','Check inherited tool access.');
  if('system_prompt' in f)w('system','Inline system_prompt metadata.','Check whether the agent expects instructions in the body.');
  if(f.kind==='remote'&&/^\s+key:\s*["']?sk-[\w-]{8,}/m.test(front))w('auth','Possible literal API key in remote agent.','Remove it and rotate exposed credentials.');
 }
 if(!claude||!(skill||kind==='agent'))return;
 if(/^(?:gpt-|gemini-)/i.test(f.model||''))w('model','Model belongs to another provider.','Confirm that a compatible model alias exists.');
 if(/^hooks:[ \t]*\r?\n[ \t]+(\w+):/m.test(front)){
  const event=front.match(/^hooks:[ \t]*\r?\n[ \t]+(\w+):/m)[1];
  if(!['PreToolUse','PostToolUse','PostToolUseFailure','Stop','SubagentStart','SubagentStop','SessionStart','SessionEnd','PermissionRequest','UserPromptSubmit','Notification','PreCompact','PostCompact','TaskCompleted','TeammateIdle','ConfigChange','InstructionsLoaded','WorktreeCreate','WorktreeRemove','CwdChanged','FileChanged','Elicitation','ElicitationResult'].includes(event))w('event','Unrecognized hook event.','Check the event name against the installed version.');
 }
 for(const key of ['tools','disallowedTools','disallowed-tools']){
  const values=(f[key]||'').replace(/^\[|\]$/g,'').split(',').map(s=>s.trim());
  if(values.some(x=>/^[A-Z][A-Za-z]+$/.test(x)&&!tools.has(x)))w('tool','Tool outside the built-in list.','Verify the exact tool name and client version.');
 }
 if(kind==='agent'&&name.includes(':'))w('namespace','Local agent name uses a namespace separator.','Use a simple local identifier.');
 if(!skill)return;
 if(f.agent&&/^-/.test(f.agent))w('agent','Agent selector begins with a hyphen.','Use an installed agent identifier.');
 if(f.context==='fork'&&body.trim().length<150&&/^(?:This|The|Here|It)\b/i.test(body.trim())&&!/\b(?:run|check|review|verify|analyze|return|produce|write|create|list|generate)\b/i.test(body))w('fork','Forked agent has context but no clear action.','Specify an action and expected result.');
 if(/(?:^|\s)\/(Users|home)\/[\w.-]+\//.test(body))w('home','User-specific path in skill.','Use a project-relative path.');
 if(/^(?:claude|anthropic)(?:[-:]|$)/i.test(name))w('reserved','Skill name may collide with a reserved namespace.','Choose a task-specific name.');
 if(/^(helper|utility|misc|tools?)$/i.test(name))w('vague','Generic skill identifier.','Name the task and subject.');
 if(/^(I|We) (can|will|help)\b/i.test(desc))w('voice','First-person skill description.','Describe the action and when to invoke it.');
 let fence=false;
 for(const line of body.split(/\r?\n/)){
  if(/^\s*(?:~~~|\x60{3})/.test(line))fence=!fence;
  else if(fence&&/\$\d+/.test(line.replace(/\\[\s\S]/g,"")))w('argument','Position placeholder inside a code block.','Check whether skill expansion changes the example.');
  else if(fence&&/!\x60/.test(line))w('inline','Dynamic command inside a fenced example.','Remove executable syntax from examples.');
  else if(/\S!\x60/.test(line))w('boundary','Inline command attached to preceding text.','Check the command boundary before relying on expansion.');
 }
}
function documents({exists,read},add){
 const ignore='.kiroignore';
 if(exists(ignore))require('./guidance').ignore(read(ignore)||'',(code,msg,fix)=>add('ignore-'+code,ignore,null,msg,fix));
 for(const file of ['AGENTS.md','CLAUDE.md','GEMINI.md','.github/copilot-instructions.md']){
  if(!exists(file))continue;
  const raw=read(file)||'';
  const w=(code,msg,fix,line=null)=>add('instructions-'+code,file,line,msg,fix);
  if(file.startsWith('.github')){
   if(!raw.trim())w('empty','No Copilot instructions.','Add project-specific guidance.');
   if(/(?:^|\s)@~\//.test(raw))w('home-import','Reference points outside the repository.','Include the relevant guidance locally.');
   if(/\b(?:follow|see|consult) [^\n]{0,80}https?:\/\//i.test(raw))w('external','Review guidance depends on an external page.','Include essential review rules directly.');
   continue;
  }
  if(file==='AGENTS.md'&&/(?:^|\s)\/(?:home|Users)\/[\w.-]+\//.test(raw))w('home','Machine-specific home path.','Use a repository-relative location.');
  if(file==='CLAUDE.md')require('./guidance').prose(raw,w);
  if(file==='AGENTS.md'||file==='GEMINI.md'){
   if(!raw.trim())w('empty','Instruction file has no readable text.','Check file size and add project instructions.');
   if(/\b[A-Z][A-Z_]*(?:API_KEY|TOKEN|PASSWORD)\s*=\s*["']?[A-Za-z0-9_-]{16,}/.test(raw))w('credential','Possible literal credential in shared instructions.','Remove the value and rotate it if real.');
   if(/\bfollow best practices\b/i.test(raw)&&!/\b(?:run|test|build|lint)\b/i.test(raw))w('generic','Broad advice without verification steps.','List one concrete project check.');
   if(file==='GEMINI.md'&&(raw.match(/^\s*\x60{3}/gm)||[]).length%2)w('fence','Unclosed code block.','Close the Markdown fence.');
   if(file==='AGENTS.md'&&/^##\s+/m.test(raw)&&!/(?:\b(?:npm|pnpm|yarn|bun|cargo|pytest|gradle|go|make|mvn|dotnet|swift|python|deno|uv|ruby|composer)\s+[\w:-]+|\b(?:test|verify|build|check|lint)\b)/i.test(raw))w('command','No obvious validation step in this guide.','Document how contributors verify changes.');
   if(raw.trim().length>(file==='GEMINI.md'?50:80)&&!/^#{1,6}\s/m.test(raw)&&!/^[-=]{3,}$/m.test(raw))w('sections','Long instructions without section headings.','Group related tasks under Markdown headings.');
   if(/^#\s+(?:build|test|install|setup)\b/im.test(raw)&&!/^#{1,3}\s+(?:project|overview|about|context)\b/im.test(raw)&&raw.length<300)w('context','Short command guide without a project overview.','Explain what the project does and where to start.');
   if(/^---\s*\n(?:[\w-]+:[^\n]*\n){2,}---\s*$/m.test(raw)&&/^(?:context|allowed-tools|agent):/m.test(raw))w('embedded','Skill-specific metadata in shared instructions.','Move skill configuration to the intended client file.');
  }
  let fence=false,level=0;
  const stack=[],imports=new Set(),seen=new Set();
  for(const [index,line] of raw.split(/\r?\n/).entries()){
   if(/^\s*(?:~~~|\x60{3})/.test(line)){fence=!fence;continue;}
   if(fence)continue;
   const h=line.match(/^(#{1,6})\s/);
   if(h){
    if(level&&h[1].length>level+1)w('heading','Heading jumps a level.','Nest sections one level at a time.',index+1);
    level=h[1].length;
   }
   if(file!=='CLAUDE.md')continue;
   for(const [,path] of line.matchAll(/(?:^|\s)@([\w.-]+(?:\/[\w.-]+)*\.md)\b/g)){
    if(imports.size>=64||path.length>255||path.split('/').includes('..'))continue;
    if(imports.has(path))w('duplicate','Repeated document import.','Keep one reference.',index+1);
    else if(!exists(path.replace(/^\.\//,'')))w('missing','Referenced local document unavailable.','Check the path and spelling.',index+1);
    imports.add(path);
   }
   const tag=line.trim().match(/^<(\/?)([a-z][\w-]*)>$/i);
   if(!tag||['br','hr','img','input','link','meta','source','wbr','col','base','embed','area','track','param'].includes(tag[2].toLowerCase()))continue;
   if(!tag[1])stack.push([tag[2],index+1]);
   else if(!stack.length)seen.add('orphan');
   else if(stack.pop()[0]!==tag[2])seen.add('order');
  }
  if(stack.length)w('unclosed','Open instruction tag.','Close the matching section.',stack[0][1]);
  if(seen.has('orphan'))w('orphan','Closing tag without an opening tag.','Check the section boundaries.');
  if(seen.has('order'))w('order','Instruction tags close in the wrong order.','Close the innermost section first.');
  if(file==='CLAUDE.md'&&(raw.match(/\b(?:IMPORTANT|MUST|NEVER|ALWAYS|CRITICAL)\b/g)||[]).length>=5)w('emphasis','Repeated strong emphasis.','Reserve uppercase markers for the most important constraints.');
 }
}
module.exports={meta,documents};
