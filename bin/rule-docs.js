'use strict';
// Deliberately limited flat frontmatter reader. Skip complex forms rather than
// expanding aliases or attempting full YAML. Never echo values in diagnostics.
const clean=s=>s.trim().replace(/^(['"])(.*)\1$/,'$2');
const list=s=>(s||'').replace(/^\[(.*)\]$/,'$1').split(',').map(clean).filter(Boolean);
const broad=s=>/\b(?:api[_-]?key|token|password)\s*[:=]\s*["']?[a-z0-9_-]{14,}/i.test(s);
function header(text,issue){
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
 const fields=Object.create(null),raw=Object.create(null),pos=Object.create(null);
 const present=lines[0].trim()==='---';
 let end=0;
 if(present){
  end=lines.findIndex((s,i)=>i>0&&/^---\s*$/.test(s));
  if(end<0){issue('syntax','Unclosed metadata block.','Add the closing --- line.',1);return;}
  let key;
  for(let i=1;i<end;i++){
   const line=lines[i];
   if(/^\s*(#|$)/.test(line))continue;
   if(/^\s/.test(line)){
    if(key&&/^\s+-\s+/.test(line)&&!raw[key]){
     const item=line.trim().slice(1).trim();
     if(/^\*/.test(item))issue('alias','Unquoted wildcard in YAML list.','Quote glob expressions.',i+1);
     if(!clean(item))issue('blank-item','Empty metadata list entry.','Remove the empty entry.',i+1);
     fields[key]+=(fields[key]?',':'')+clean(item);
    }
    continue;
   }
   const m=line.match(/^([\w-]+):(?:\s+(.*))?$/);
   if(!m)return;
   key=m[1];
   const value=(m[2]||'').replace(/\s+#.*$/,'').trim();
   if(/^\[/.test(value)&&!value.endsWith(']')){
    if(end===i+1)issue('syntax','Incomplete metadata list.','Close the bracket or quote the pattern.',i+1);
    return;
   }
   if(Object.hasOwn(fields,key))issue('duplicate','Repeated metadata field.','Keep one definition per field.',i+1);
   raw[key]=value;fields[key]=clean(value);pos[key]=i+1;
  }
 }
 return {fields,raw,pos,present,body:present?lines.slice(end+1).join('\n'):text};
}
function review(kind,text,issue,file){
 const meta=header(text,issue);
 if(!meta)return;
 const {fields:f,raw,pos,present,body}=meta;
 const warn=(code,key,msg,fix)=>issue(code,msg,fix,pos[key]||1);
 require('./instruction-advice').meta(file,kind,f,body,text,issue);
 const keys=Object.keys(f);
 const allowed={cursor:'description globs alwaysApply name',cline:'paths name description',steering:'inclusion name description fileMatchPattern',style:'name description keep-coding-instructions'};
 if(allowed[kind]){
  const extra=keys.find(k=>!allowed[kind].split(' ').includes(k));
  if(extra)warn('field',extra,'Unrecognized metadata field.','Verify the field against your editor version.');
 }
 if(broad(body))issue('literal','Possible embedded credential in instructions.','Replace it with a named secret reference.');
 if(!body.trim()&&!['skill','agent','gemini'].includes(kind))issue('empty','No readable instructions.','Check file size and add concrete instructions.');
 if(!present&&['cursor','power','style'].includes(kind))issue('header','No metadata block found.','Add metadata between --- lines.');
 if(kind==='cursor'||kind==='cline'){
  const k=kind==='cursor'?'globs':'paths';
  if(kind==='cline'&&raw.paths&&!raw.paths.startsWith('['))warn('scalar',k,'Paths should be a list.','Use a YAML list of quoted patterns.');
  const patterns=list(f[k]);
  if(patterns.some(x=>x.includes('[')&&!x.includes(']')))warn('glob',k,'Unclosed pattern bracket.','Close or escape the bracket.');
  if(kind==='cline'&&patterns.some(x=>x.startsWith('/')))warn('root',k,'Absolute-looking glob.','Use repository-relative patterns.');
  if(kind==='cursor'&&f.alwaysApply==='true'&&patterns.length)warn('redundant',k,'Always-on scope overrides file selection.','Choose always-on or file-scoped rules.');
  if(kind==='cursor'&&present&&!f.description&&!patterns.length&&f.alwaysApply!=='true')warn('manual',k,'This rule may require manual mention.','Add a description or pattern if automatic selection is intended.');
 }
 if(kind==='steering'){
  const mode=f.inclusion;
  if(mode&&!['always','manual','fileMatch','auto'].includes(mode))warn('mode','inclusion','Unexpected steering mode.','Check the inclusion mode.');
  if(mode==='fileMatch'&&!f.fileMatchPattern||mode==='auto'&&!f.description)warn('missing','inclusion','Missing selection criteria.','Provide a file pattern for fileMatch or a description for auto.');
  if(!raw.fileMatchPattern?.startsWith('[')&&f.fileMatchPattern?.includes(',')&&!f.fileMatchPattern.includes('{'))warn('comma','fileMatchPattern','A comma may be treated literally.','Use separate patterns or a supported brace expression.');
  if(f.fileMatchPattern&&mode!=='fileMatch')warn('ignored','fileMatchPattern','Pattern without fileMatch scope.','Select fileMatch or remove the pattern.');
  if(!mode&&f.name&&f.description)warn('implicit','name','Selection metadata but no inclusion mode.','Confirm that always-on loading is intended.');
  if(mode==='auto'&&f.description&&f.description.length<20)warn('brief','description','Very brief selection hint.','Describe a specific task and trigger.');
 }
 if(kind==='power'){
  const terms=list(f.keywords);
  if(present&&!terms.length)warn('keywords','keywords','No activation keywords.','Add relevant search terms.');
  if(new Set(terms).size<terms.length)warn('repeat','keywords','Repeated keyword.','Remove redundant terms.');
  if(f.name&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.name))warn('name','name','Unexpected power name.','Use lowercase words with hyphens.');
 }
 if(kind==='windsurf'){
  if(f.trigger==='model_decision'&&!f.description)warn('description','trigger','Missing selection description.','Explain when this rule applies.');
  if(f.trigger==='glob'&&!f.globs)warn('pattern','trigger','Missing file scope.','Add globs for the target files.');
 }
 if(kind==='style'){
  if(!f.description)warn('description','description','No output style description.','Explain how the style changes replies.');
  const key='keep-coding-instructions';
  if(Object.hasOwn(raw,key)&&! /^(true|false)$/i.test(raw[key]))warn('flag',key,'Unexpected coding instructions flag.','Use a boolean without quotes.');
 }
 if(kind==='agent'){
  if(!f.tools&&!f.disallowedTools)warn('inherit','tools','Agent may inherit all available tools.','Check whether access should be narrower.');
  const denied=new Set(list(f.disallowedTools));
  if(list(f.tools).some(x=>denied.has(x)))warn('overlap','tools','A tool is both included and excluded.','Keep only the intended access decision.');
  if(/\b\w+\(/.test(f.disallowedTools||''))warn('specifier','disallowedTools','A scoped denial may remove the entire tool.','Verify tool-level restrictions.');
  if(f.name&&/\s/.test(f.name))warn('name','name','Whitespace in agent identifier.','Use a hyphenated name.');
 }
 if(kind==='skill'){
  const hostSpecific=file.startsWith('.claude/')||file.startsWith('skills/');
  if(!hostSpecific)return;
  if(f.allowed_tools)warn('spelling','allowed_tools','Unexpected tool field spelling.','Use allowed-tools.');
  if(list(f['allowed-tools']).includes('Bash'))warn('shell','allowed-tools','Unrestricted shell permission.','Limit preapproval to the specific commands needed.');
  if(!f['argument-hint']&&/\$ARGUMENTS\[\d+\]/.test(body))warn('hint','argument-hint','Positional argument without guidance.','Describe the expected arguments.');
  if(/^(deploy|publish|release)(-|$)/.test(f.name||'')&&f['disable-model-invocation']!=='true')warn('side-effect','name','A release skill may run automatically.','Review whether it should require an explicit invocation.');
  if(/<\/?[a-z][^>]*>/i.test((f.name||'')+' '+(f.description||'')))warn('xml','description','XML-like markup in metadata.','Use plain text for the name and description.');
  if(/\[(?:TODO|FIXME)\b/i.test(f.description||''))warn('todo','description','Unfinished skill description.','Replace the template placeholder.');
 }
 if(kind==='gemini'){
  if(!f.description||!f.name)warn('identity','name','Incomplete agent identity.','Supply both name and description.');
  if(+f.temperature>2||+f.temperature<0||+f.max_turns<=0||+f.timeout_mins<=0)warn('range','temperature','Unexpected sampling or execution limit.','Review temperature and positive limits.');
 }
}
const dirs={'.kiro/steering':'steering','.kiro/powers':'power','.windsurf/rules':'windsurf','.cursor/rules':'cursor','.clinerules':'cline','.claude/output-styles':'style','.gemini/agents':'gemini','.claude/agents':'agent','.claude/skills':'skill','skills':'skill'};
module.exports=function scan({read,exists,listDir},add){
 require('./instruction-advice').documents({exists,read},add);
 if(!listDir)return;
 let budget=160;
 for(const [dir,kind] of Object.entries({...dirs,...Object.fromEntries(['.cline','.github','.kiro','.cursor','.codex','.windsurf','.opencode'].map(host=>[host+'/skills','skill']))})){
  for(const name of listDir(dir).sort()){
   const suffix=kind==='power'?'/POWER.md':kind==='skill'?'/SKILL.md':'';
   if(!suffix&&!name.endsWith(kind==='cursor'?'.mdc':'.md'))continue;
   if(--budget<0)return add('review-cap',dir,null,'Document limit reached.','Review remaining rules manually.');
   const file=dir+'/'+name+suffix;
   if(exists(file))review(kind,read(file),(code,msg,fix,line=null)=>add('doc-'+kind+'-'+code,file,line,msg,fix),file);
  }
 }
};
