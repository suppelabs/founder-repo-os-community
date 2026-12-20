'use strict';
// Inspect a conservative subset of YAML. Never load tags, aliases or includes.
// Split only at the outer level and leave quoted patterns intact.
function split(s){
 const parts=[];
 let depth=0,quote='',start=0;
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quote){
   if(c==='\\'&&quote==='"')i++;
   else if(c===quote)quote='';
  }else if(c==='"'||c==="'")quote=c;
  else if(c==='['||c==='{')depth++;
  else if(c===']'||c==='}')depth--;
  else if(!depth&&c===','){parts.push(s.slice(start,i).trim());start=i+1;}
 }
 if(depth||quote)return null;
 return parts.concat(s.slice(start).trim()).filter(Boolean);
}
const scalar=s=>s.trim().replace(/^(['"])(.*)\1$/,'$2');
function parse(raw){
 const rows=raw.split(/\r?\n/).filter(s=>s.trim()&&!/^\s*#/.test(s));
 if(rows.some(s=>s.length>8192||/\s#|:\s*[|>&!]/.test(s)))return null;
 const result=[],doc=Object.create(null);
 let rule,section,field;
 for(const row of rows){
  if(!/^\s/.test(row)){
   const top=row.match(/^([\w-]+):\s*(.*)$/);
   if(!top)return null;
   section=top[1];
   doc[section]=top[2];
   if(section==='rules'&&top[2]){
    if(!/^\[.*\]$/.test(top[2]))return null;
    const items=split(top[2].slice(1,-1));
    if(!items)return null;
    result.push(...items);
   }
   continue;
  }
  if(section!=='rules')continue;
  const s=row.trim();
  if(s.startsWith('- ')&&field&&/^\s{6,}- /.test(row)){
   rule[field].push(scalar(s.slice(2)));continue;
  }
  if(s.startsWith('- ')){
   field=null;
   if(s.startsWith('- {')){result.push(s.slice(2));rule=null;continue;}
   rule=Object.create(null);result.push(rule);
  }
  const m=s.replace(/^- /,'').match(/^([\w-]+):\s*(.*)$/);
  if(!rule||!m)return null;
  field=m[2]?null:m[1];
  rule[m[1]]=m[2]||[];
 }
 if(result.length>500)return null;
 for(const [i,entry] of result.entries()){
  let r=entry;
  if(typeof entry==='string'){
   if(!/^\{.*\}$/.test(entry))return null;
   const parts=split(entry.slice(1,-1));
   if(!parts)return null;
   r=Object.create(null);
   for(const part of parts){
    const m=part.match(/^([\w-]+):\s*(.+)$/);
    if(!m)return null;
    r[m[1]]=m[2];
   }
   result[i]=r;
  }
  for(const [k,v] of Object.entries(r)){
   if(Array.isArray(v))continue;
   if(v.startsWith('[')){
    if(!v.endsWith(']'))return null;
    const items=split(v.slice(1,-1));
    if(!items)return null;
    r[k]=items.map(scalar);
   }else r[k]=scalar(v);
  }
 }
 return {doc,result};
}
module.exports=function policy(raw,w){
 const data=parse(raw);
 if(!data)return w('limited','This YAML layout was not fully inspected.','Review these permissions manually.');
 const {doc,result}=data;
 if('capability' in doc||'effect' in doc)w('root','Rule fields at document root.','Put entries under rules.');
 if(doc.policies&&!doc.policies.startsWith('['))w('policies','Expected a policy list.','List presets as a YAML sequence.');
 const domains=new Set();
 for(const r of result){
  if(r.capability==='*')w('capability','Wildcard capability.','Specify an individual capability.');
  if(r.effect&&!['allow','deny','ask','evaluate'].includes(r.effect))w('effect','Unrecognized permission effect.','Review allow, deny, ask or evaluate.');
  if('comment' in r)w('field','Comment stored as a rule field.','Use a YAML comment.');
  if(!('match' in r)){
   if(r.capability==='shell'&&r.effect==='allow'&&!r.exclude)w('broad','Unrestricted shell permission.','Limit allowed commands with match.');
   continue;
  }
  if(!Array.isArray(r.match)){w('list','Expected a list of patterns.','Use a YAML sequence.');continue;}
  if(!r.match.length)w('empty','Empty pattern list.','Supply explicit patterns.');
  for(const value of r.match){
   if(r.capability==='shell'&&value.includes('**'))w('glob','Double wildcard in shell pattern.','Review shell wildcard semantics.');
   if(r.capability==='mcp'&&value.startsWith('@'))w('server','Tool reference used as a permission pattern.','Use server/tool or server/*.');
   if(r.capability!=='sandbox_network')continue;
   if(r.effect==='allow'&&value.startsWith('*.'))domains.add(value.slice(2).toLowerCase());
   if(r.effect==='deny'){
    const parts=value.toLowerCase().split('.');
    if(parts.length<128&&parts.some((_,i)=>i>0&&domains.has(parts.slice(i).join('.'))))
     w('order','Specific network denial follows a broad allow.','Place specific denies first for first-match host filters.');
   }
  }
 }
};
