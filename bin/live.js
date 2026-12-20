'use strict';
// Editor checks use caller-provided buffers. No disk reads or shell commands.
const {conflicts,lines}=require('./policy');
const normalize=require('./npm-options');
function location(uri){
 try{
  const url=new URL(uri);
  if(!['file:','vscode-remote:'].includes(url.protocol))return;
  const file=decodeURIComponent(url.pathname.split('/').pop());
  if(!/^(?:AGENTS\.md|CLAUDE\.md|GEMINI\.md|AI_AGENT_RULES\.md|README\.md|package\.json)$/i.test(file))return;
  return {file,dir:new URL('.',url).href};
 }catch{return;}
}
function diagnostics(docs){
 const groups=new Map(),output=new Map();
 for(const [uri,text] of docs){
  const loc=location(uri);
  if(!loc||typeof text!=='string'||text.length>262144)continue;
  if(!groups.has(loc.dir))groups.set(loc.dir,new Map());
  groups.get(loc.dir).set(loc.file,{uri,text});
  output.set(uri,[]);
 }
 for(const group of groups.values()){
  const add=(file,num,code,message)=>{
   const {uri,text}=group.get(file),line=num-1;
   const dest=output.get(uri);
   if(dest.length>=100)return;
   const width=text.split(/\r?\n/)[line]?.length||1;
   dest.push({range:{start:{line,character:0},end:{line,character:width}},severity:2,source:'Founder Repo Check',code,message});
  };
  const names=[...group.keys()].filter(f=>!/^package\.json$/i.test(f));
  const rules=names.filter(f=>!/^README\.md$/i.test(f));
  for(const c of conflicts(rules,f=>group.get(f).text)){
   if(!c.allow||!c.deny)continue;
   for(const [a,b] of [[c.allow,c.deny],[c.deny,c.allow]])
    add(a.file,a.line,c.id,'Conflicting instructions in '+b.file+' (line '+b.line+'). '+c.fix);
  }
  if(!group.has('package.json'))continue;
  let pkg;
  try{pkg=JSON.parse(group.get('package.json').text);}catch{
   add('package.json',1,'manifest','Invalid JSON. Check quotes, commas and braces.');continue;
  }
  if(!pkg||typeof pkg!=='object'||Array.isArray(pkg)){
   add('package.json',1,'manifest','Expected a JSON object.');continue;
  }
  if(pkg.workspaces)continue;
  for(const f of names)lines(group.get(f).text,(line,n)=>{
   if(line.length>4096)return;
   for(const m of normalize(line).matchAll(/\b(?:npm|pnpm|yarn|bun)[ \t]+run(?:-script)?[ \t]+(?:(["'])([\w:@./+-]+)\1|([\w:@./+][\w:@./+-]*))(?=$|[\s\x60;&|)])/g)){
    if(/(?:--workspace\b|--workspaces\b|-w\b|--prefix\b|--cwd\b|--filter\b|--dir\b|--if-present\b)/.test(line))continue;
    const key=m[2]||m[3];
    if(!Object.hasOwn(pkg.scripts||{},key)||typeof pkg.scripts[key]!=='string'||!pkg.scripts[key].trim())
     add(f,n,'agent-commands','No usable script "'+key+'" in the adjacent package.json.');
   }
  });
 }
 return output;
}
module.exports={location,diagnostics};
