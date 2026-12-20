'use strict';
// Static review only. Never copy configuration values into diagnostics.
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const strings=x=>Array.isArray(x)&&x.every(s=>typeof s==='string'&&s.trim());
function server(v,issue){
 const args=strings(v.args)?v.args:[];
 if(v.type!==undefined&&!['stdio','sse','http','streamable-http'].includes(v.type))
  issue('type','Unrecognized transport type.','Verify the transport against the client configuration.');
 if(v.disabled!==undefined&&typeof v.disabled!=='boolean')issue('disabled','Invalid disabled flag.','Use true or false.');
 if(v.autoApprove!==undefined){
  if(!strings(v.autoApprove))issue('approval-format','Invalid approval list.','List individual tool names.');
  else if(v.autoApprove.some(x=>x.includes('*')))issue('approval-all','Wildcard approval may grant broad access.','Require confirmation or name individual tools.');
  else if(v.autoApprove.length)issue('approval','Tools may run without confirmation.','Review these exceptions against the project needs.');
 }
 if(v.alwaysAllow===true||v.trust===true)issue('trust','Explicit trust is enabled.','Review the server and require confirmation where possible.');
 if(v.command&&v.headers!==undefined)issue('local-headers','Headers accompany a local command.','Verify whether this client can apply HTTP headers to this transport.');
 if(!v.command&&strings(v.args))issue('remote-args','Command arguments appear on a remote server.','Review the selected transport.');
 if(typeof v.command!=='string')return;
 const tool=v.command.trim().split(/[\\/]/).pop().toLowerCase().replace(/\.(exe|cmd)$/,'');
 if(['sh','bash','zsh','cmd','powershell','pwsh'].includes(tool)&&args.some(a=>/^(-c|\/c|-command|-encodedcommand)$/i.test(a)))
  issue('shell','The server starts through a shell command.','Review expansions and prefer direct executable arguments.');
 if(['npx','npm','pnpm','uvx','bunx'].includes(tool)&&args.some(a=>/@latest$/.test(a)))
  issue('floating','A launcher selects the latest package at runtime.','Pin a reviewed version for repeatable starts.');
 if(tool==='docker'){
  if(args.some(a=>a==='--privileged'||a==='--privileged=true'))issue('privileged','Container requests elevated privileges.','Remove privileges that the server does not require.');
  if(args.some(a=>a.includes('/docker.sock')))issue('socket','Container arguments reference a Docker socket.','Review access to the host container engine.');
  if(args.some(a=>/^(-v|--volume=)?\/:/.test(a)||/(^|,)source=\/(,|$)/.test(a)))issue('mount','Host root appears in the mount configuration.','Limit access to a dedicated directory.');
 }
}
const stacks=[
 ['mix.exs','Elixir','mix test',['test']],
 ['pubspec.yaml','Dart','dart test',['test']],
 ['build.zig','Zig','zig build test',['src']],
 ['build.gradle.kts','Kotlin DSL','./gradlew test',['gradlew']],
 ['CMakeLists.txt','CMake','ctest --test-dir build',['tests']],
 ['deno.json','Deno','deno test',['tests']]
];
function project({read,exists,rules,readme},add){
 const file='.claude/settings.json';
 if(exists(file)){
  const warn=(id,cause,fix)=>add('claude-'+id,file,null,cause,fix);
  let settings;
  try{settings=JSON.parse(read(file));}catch{warn('json','Cannot parse settings.','Check JSON syntax and file size.');}
  if(settings!==undefined&&!object(settings))warn('object','Settings must be an object.','Check the top-level structure.');
  if(settings?.enableAllProjectMcpServers===true)warn('servers','All project MCP servers are enabled.','Review each server before enabling it.');
  const p=settings?.permissions;
  if(p!==undefined&&!object(p))warn('permissions','Invalid permissions block.','Use a permissions object.');
  if(object(p)){
   if(p.defaultMode==='bypassPermissions')warn('bypass','Permission checks are bypassed.','Use a mode that prompts for sensitive actions.');
   for(const k of ['allow','ask','deny'])if(p[k]!==undefined&&!strings(p[k]))warn(k,'Invalid '+k+' list.','Use non-empty permission names.');
   if(strings(p.allow)){
    if(p.allow.some(x=>/^(\*|Bash|Bash\(\*\)|mcp__\*)$/.test(x.trim())))warn('broad','Broad tool permissions found.','Narrow the allowed operations.');
    const denied=new Set([p.deny,p.ask].filter(strings).flat());
    if(p.allow.some(x=>denied.has(x)))warn('overlap','An allowed rule also requires review or denial.','Resolve duplicate policy decisions.');
   }
  }
 }
 const docs=[...new Set([readme,...rules].filter(Boolean))].map(f=>[f,read(f)]);
 for(const [manifest,name,command,paths] of stacks){
  if(!exists(manifest))continue;
  const text=read(manifest);
  if(!text.trim()){add('stack-manifest',manifest,null,name+' manifest is empty or unavailable.','Check file size and contents.');continue;}
  if(name==='Dart'&&/^\s*flutter\s*:/m.test(text))continue;
  const recommended=command;
  if(name==='Zig'&&!/step\(\s*"test"/.test(text))continue;
  if(!docs.some(([,s])=>s.includes(recommended))&&paths.every(exists))
   add('stack-guide',manifest,null,name+' test entry point needs confirmation.','Verify the project command before documenting it, for example '+recommended+'.');
  if(name==='Kotlin DSL'&&!exists('gradlew'))for(const [f,s] of docs){
   const line=s.split(/\r?\n/).findIndex(l=>/(?:^|[\s`])\.\/gradlew\s+test\b/.test(l));
   if(line>=0)add('stack-wrapper',f,line+1,'The documented Gradle wrapper is missing at the root.','Check the working directory or document the installed Gradle command.');
  }
 }
}
module.exports={server,project};
