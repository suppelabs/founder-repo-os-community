'use strict';
const dirs=[
 ['.kiro/agents','.md','kiro'],
 ['.github/agents','.agent.md','copilot'],['.github/prompts','.prompt.md','prompt'],
 ['.github/instructions','.instructions.md','scope'],['.claude/rules','.md','claude'],
 ['.cursor/agents','.md','cursor'],['.codex/agents','.toml','codex'],
 ['.gemini/commands','.toml','gemini'],['.opencode/agents','.md','agent'],['.opencode/agent','.md','agent'],['.opencode/commands','.md','command']
];
function doc(kind,source,w){
 const lines=source.replace(/^\uFEFF/,'').split(/\r?\n/),end=lines[0].trim()==='---'?lines.findIndex((s,i)=>i>0&&s.trim()==='---'):-1;
 const front=end>0?lines.slice(1,end).join('\n'):'';
 const body=lines.slice(end+1).join('\n').trim();
 const f=Object.create(null);
 for(const line of front.split('\n')){
  const m=line.match(/^([\w-]+):\s*(.*)$/);
  if(m)f[m[1]]=m[2].trim().replace(/^(['"])(.*)\1$/,'$2');
 }
 function fields(names){
  const expected=new Set(names.split(' '));
  if(Object.keys(f).some(k=>!expected.has(k)))w('field','Unrecognized metadata for this file type.','Check the target client’s supported fields.');
 }
 if(kind==='kiro'){
  if(!front)w('header','Missing agent metadata.','Start with a delimited metadata block.');
  if(f.name==='plan')w('reserved','Agent name overlaps the built-in planner.','Choose a distinct agent name.');
 }
 if(kind==='scope'){
  fields('applyTo excludeAgent description name');
  if(!f.applyTo)w('match','No file selection pattern.','Specify applyTo for scoped instructions.');
  if(f.excludeAgent&&!['code-review','coding-agent'].includes(f.excludeAgent))w('exclude','Unexpected agent exclusion.','Verify the target agent.');
 }
 if(kind==='claude')fields('paths description name');
 if(['scope','claude'].includes(kind)&&front.split('\n').some(s=>s.includes('[')&&!s.includes(']')&&!s.trim().endsWith('[')))w('bracket','Possible unclosed glob bracket.','Close or escape the bracket.');
 if(kind==='copilot'){
  if(f['reasoning-effort']&&!['low','medium','high','xhigh','minimal'].includes(f['reasoning-effort']))w('effort','Unrecognized reasoning effort.','Review the model-specific effort choices.');
  fields('reasoning-effort name description target infer tools mcp-servers model handoffs user-invocable disable-model-invocation argument-hint agents metadata');
  if(f.target&&!['vscode','github-copilot'].includes(f.target))w('target','Unexpected target environment.','Check the intended host.');
  if('infer' in f){
   if(!/^(true|false)$/.test(f.infer))w('boolean','Unrecognized infer value.','Check the expected boolean type.');
   w('infer','Legacy agent selection field.','Review current agent invocation controls.');
  }
  if(body.length>30000)w('length','Long agent instructions.','Check the host limit and move detail to references.');
  if('handoffs' in f&&f.target!=='vscode')w('handoff','Editor-specific handoffs may be ignored on GitHub.','Check the target environment.');
  if('mcp-servers' in f){
   if(/\$\{\{\s*secrets\.(?!COPILOT_MCP_)/.test(front))w('secret','MCP secret has an unexpected prefix.','Check the allowed secret namespace.');
   if(!/^\s+tools:/m.test(front))w('tools','No explicit MCP tool list.','Check which tools the server should expose.');
  }
 }
 if(kind==='prompt')fields('description name mode agent model tools argument-hint');
 if((kind==='prompt'||kind==='cursor')&&!body)w('empty','Instruction body is empty.','Describe the task after the metadata.');
 if((kind==='cursor'||kind==='agent')&&!f.description)w('description','No agent selection guidance.','Describe when to delegate to the agent.');
 if(kind==='cursor'&&/^readonly:\s*["']/.test(front.split('\n').find(x=>x.startsWith('readonly:'))||''))w('readonly','Quoted readonly flag.','Use an unquoted boolean.');
 if(kind==='agent'){
  if(f.mode&&!['primary','subagent','all'].includes(f.mode))w('mode','Unrecognized agent mode.','Check primary, subagent or all.');
  if(f.color&&!/^(?:#[0-9a-f]{6}|primary|secondary|accent|success|warning|error|info)$/i.test(f.color))w('color','Unexpected agent color.','Use a six-digit hex color or a theme name.');
  if('steps' in f&&(!Number.isSafeInteger(Number(f.steps))||Number(f.steps)<1))w('steps','Invalid step budget.','Choose a positive integer.');
  if('maxSteps' in f)w('legacy','Legacy step budget.','Use steps alone.');
  for(const key of ['temperature','top_p'])if(key in f&&(!f[key]||!Number.isFinite(Number(f[key]))||Number(f[key])<0||Number(f[key])>(key==='temperature'?2:1)))w(key,'Sampling parameter outside the expected range.','Review '+key+' for the selected provider.');
  for(const key of ['disable','disabled','hidden'])if(key in f&&!/^(true|false)$/.test(f[key]))w('flag','Invalid agent flag.','Use true or false.');
  if(f.hidden==='true'&&f.mode==='primary')w('visibility','Hidden flag on a primary agent.','Review subagent visibility.');
 }
 if(kind==='command'){
  if('template' in f)w('template','Template stored in frontmatter.','Use the Markdown body for command instructions.');
  if(/!\x60[^\x60\n]*\$[1-9]/.test(body))w('argument','Argument expansion in shell snippet.','Review quoting before using dynamic values.');
 }
}
function toml(kind,raw,w){
 // Stop scanning keys at the first table or multiline value.
 const fields=new Map();
 for(const line of raw.split(/\r?\n/)){
  if(/^\s*\[/.test(line))break;
  const m=line.match(/^\s*(\w+)\s*=\s*(.*)$/);
  if(m)fields.set(m[1],m[2]);
  if(/"""|'''/.test(line))break;
 }
 if(kind==='codex'){
  if(!fields.has('description')||!fields.has('developer_instructions'))w('required','Incomplete agent definition.','Supply description and developer_instructions.');
  if(fields.has('sandbox_mode'))w('session','Agent requests a session sandbox setting.','Verify effective sandbox permissions.');
  if(/^["'](?:explorer|worker|default)["']/.test(fields.get('name')||''))w('builtin','Name overlaps a built-in agent.','Confirm that the override is intentional.');
 }else{
  if(!fields.has('prompt'))w('prompt','No prompt key found.','Define the command prompt.');
  if(!fields.has('description')&&!/^\s*description\s*=/m.test(raw))w('description','No command description.','Add a short command summary.');
  if(raw.includes('!{')&&raw.split('{').length!==raw.split('}').length)w('braces','Unbalanced command braces.','Review nesting in the command template.');
 }
}
module.exports=function scan({read,exists,listDir},add){
 if(!listDir)return;
 let budget=120;
 for(const [dir,ext,kind] of dirs)for(const name of listDir(dir).sort()){
  if(!name.endsWith(ext))continue;
  if(--budget<0)return add('scoped-cap',dir,null,'Instruction file limit reached.','Check remaining files manually.');
  const file=dir+'/'+name;
  if(!exists(file))continue;
  const fn=ext==='.toml'?toml:doc;
  fn(kind,read(file)||'',(code,cause,fix)=>add('scope-'+kind+'-'+code,file,null,cause,fix));
 }
};
