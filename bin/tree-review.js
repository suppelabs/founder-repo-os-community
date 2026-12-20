'use strict';
// Bounded static review of relationships. Never evaluate imports or bundled scripts.
const {lines}=require('./policy');
const path=require('path').posix;
function bytes(s){
 let n=0;
 for(const ch of s){const c=ch.codePointAt(0);n+=c<128?1:c<2048?2:c<65536?3:4;}
 return n;
}
module.exports=({read:sourceText,listDir,exists,matchesTarget:has},add)=>{
 if(!listDir||!has)return;
 const warn=(code,file,msg,fix,line=null)=>add('tree-'+code,file,line,msg,fix);
 let remaining=4*1024*1024,files=160,limited=false;
 function read(file){
  if(remaining>0&&files-- > 0){
   const value=sourceText(file)||'';
   remaining-=value.length;
   return value;
  }
  if(!limited)warn('limit',file,'Relationship review reached its read budget.','Inspect remaining files manually.');
  limited=true;
  return '';
 }
 const list=(dir,max=32)=>exists(dir)?listDir(dir).sort().slice(0,max):[];
 if(has('AGENT.md')&&!has('AGENTS.md'))warn('singular','AGENT.md','Only the singular instruction filename is present.','Check whether your client expects AGENTS.md.');
 function scope(prefix,parent){
  const normal=prefix+'AGENTS.md',override=prefix+'AGENTS.override.md';
  const file=has(override)?override:normal;
  if(!has(file))return parent;
  if(file===override&&has(normal))warn('shadow',normal,'A sibling override takes precedence in Codex.','Review both documents and consolidate instructions.');
  const size=bytes(read(file));
  if(size>32768)warn('size',file,'Instructions exceed the default 32 KiB Codex budget.','Check project_doc_max_bytes and move optional detail into references.');
  else if(size&&parent<=32768&&size+parent>32768)warn('chain',file,'Combined instructions exceed the default 32 KiB budget.','Shorten inherited instructions or check the configured limit.');
  return parent+size;
 }
 const root=scope('',0);
 for(const dir of ['packages','apps','services','src','app','lib','modules']){
  if(!has(dir+'/'))continue;
  const total=scope(dir+'/',root);
  for(const name of list(dir))if(has(dir+'/'+name+'/'))scope(dir+'/'+name+'/',total);
 }
 if(has('CLAUDE.md')){
  const managers=[new Set(),new Set()];
  let bash=false,deny=0;
  for(const [i,file] of ['CLAUDE.md','AGENTS.md'].entries()){
   if(!has(file))continue;
   lines(read(file),(s,n)=>{
    const m=s.match(/^\s*(?:[-*+]\s+)?\x60?(npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:build|test|install)\b/);
    if(m)managers[i].add(m[1]);
    if(!i&&/^allowed-tools:.*\bBash\b/i.test(s))bash=true;
    if(i&&/^\s*(?:never|do not) use Bash\b/i.test(s))deny=n;
   });
  }
  if(managers.every(m=>m.size===1)&&!managers[0].has([...managers[1]][0]))
   warn('manager','CLAUDE.md','Package manager differs from AGENTS.md.','Confirm that both files describe the same workspace and commands.');
  if(bash&&deny)warn('tool','AGENTS.md','Bash is forbidden here but listed in CLAUDE.md.','Align the intended tool permissions.',deny);
  const stack=new Set(),visited=new Set();
  let referenced=false,mentioned=false,edges=0;
  function walk(file,depth){
   if(visited.size>=24||edges>=80)return;
   stack.add(file);visited.add(file);
   lines(read(file),(s,n)=>{
    if(edges>=80)return;
    const m=s.match(/^\s*@([\w./-]+\.md)\s*$/i);
    if(file==='CLAUDE.md'){
     if(/\bread AGENTS\.md\b/i.test(s))mentioned=true;
     if(m&&/^(?:\.\/)?AGENTS\.md$/.test(m[1]))referenced=true;
     if(/(?:^|\s)@["'][^"']+\.md["']/.test(s))warn('quoted',file,'Quoted import may not resolve.','Check escaping of spaces in the import path.',n);
    }
    const link=s.match(/\]\(([-\w./]+\.md)(?:#[^)]*)?\)/i);
    if(!m&&!link)return;
    edges++;
    const rel=(m||link)[1];
    if(rel.startsWith('/'))return;
    const target=path.join(path.dirname(file),rel);
    if(target.startsWith('../'))return;
    if(!has(target)){
     if(!m)warn('link',file,'Local Markdown target could not be verified.','Check the path relative to this file.',n);
     return;
    }
    if(!m)return;
    if(stack.has(target))warn('cycle',file,'Import refers back to an ancestor.','Remove the circular reference.',n);
    else if(depth>=5)warn('depth',file,'Import chain extends beyond five levels.','Flatten the reference chain.',n);
    else if(!visited.has(target))walk(target,depth+1);
   });
   stack.delete(file);
  }
  walk('CLAUDE.md',0);
  if(mentioned&&!referenced&&has('AGENTS.md'))warn('indirect','CLAUDE.md','AGENTS.md is mentioned without a direct import.','Consider @AGENTS.md if the rules should load automatically.');
 }
 if(has('.claude-plugin/plugin.json')){
  if(has('bin/')&&list('bin').length)warn('bin','bin','Plugin includes a top-level bin folder.','Review executable discovery before distributing.');
  if(has('settings.json')){
   let settings;
   try{settings=JSON.parse(read('settings.json'));}catch{}
   if(settings?.permissions)warn('settings','settings.json','Plugin settings include permissions that may be ignored.','Check the host permission configuration separately.');
  }
 }
 if(has('.opencode/agent/'))warn('legacy','.opencode/agent','Legacy singular agent folder.','Consider migrating to .opencode/agents after checking for duplicates.');
 for(const name of list('.opencode/tools'))if(/^(bash|read|write|edit|grep|glob)\.[jt]s$/.test(name)){
  const file='.opencode/tools/'+name;
  if(/^\s*export\s+default\b/m.test(read(file)))warn('builtin',file,'Custom tool name overlaps a built-in.','Check intended tool precedence.');
 }
 for(const name of list('.kiro/powers')){
  const dir='.kiro/powers/'+name+'/';
  if(!has(dir+'plugin.json'))continue;
  if(has(dir+'POWER.md'))warn('power',dir+'POWER.md','Legacy power file next to a plugin manifest.','Check which description the client loads.');
  if(has(dir+'steering/'))warn('steering',dir+'steering','Legacy steering folder next to a plugin manifest.','Review migration to skills.');
 }
 const agents=new Map();
 function agentFiles(dir,depth){
  for(const name of list(dir,24)){
   const file=dir+'/'+name;
   if(!depth&&has(file+'/')){agentFiles(file,1);continue;}
   if(!name.endsWith('.md')||!has(file))continue;
   const body=read(file).split(/^---\s*$/m,3);
   if(body.length<3||body[0].trim())continue;
   const id=body[1].match(/^name:[ \t]*["']?([\w.-]+)["']?[ \t]*$/m)?.[1];
   if(!id)continue;
   if(agents.has(id))warn('agent',file,'Another Claude agent declares the same name.','Give each agent a distinct name.');
   agents.set(id,file);
  }
 }
 if(exists('.claude/agents'))agentFiles('.claude/agents',0);
 const skills=new Map();
 for(const dir of ['skills','.claude/skills','.agents/skills','.opencode/skills']){
  for(const name of list(dir,20)){
   const folder=dir+'/'+name,file=folder+'/SKILL.md';
   if(!has(file))continue;
   const source=read(file);
   if(!source)continue;
   const previous=skills.get(name);
   if(previous&&previous!==source)warn('copies',file,'Skill folders with the same name contain different instructions.','Compare both copies before synchronizing.');
   if(dir==='.opencode/skills'&&has('.claude/skills/'+name+'/SKILL.md'))warn('overlap',file,'Skill appears in two OpenCode discovery locations.','Confirm which copy should be used.');
   skills.set(name,source);
   if(source.trimEnd().split('\n').length>500)warn('lines',file,'Skill document exceeds 500 lines.','Move optional examples into references.');
   if(source.length>24000)warn('long',file,'Large skill document may consume substantial context.','Load extra details on demand.');
   for(const script of list(folder+'/scripts',8)){
    const target=folder+'/scripts/'+script;
    if(!has(target)||!/[.](sh|py|js)$/.test(script))continue;
    if(!source.includes(script))warn('unused',target,'Script is not named in SKILL.md.','Check whether it is called indirectly before removing it.');
    if(script.endsWith('.sh')&&/^\s*read\s+-[a-zA-Z]*p\b/m.test(read(target)))warn('prompt',target,'Interactive prompt may block unattended runs.','Document a noninteractive invocation.');
   }
  }
 }
};
