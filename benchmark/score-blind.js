'use strict';
const fs=require('node:fs'),path=require('node:path');
const {links}=require('../bin/links');
const rows=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const totals={correctPresent:0,correctMissing:0,missed:0,falseAlarm:0,unparsed:0};
const projects=new Set(),docs=new Set();
let last,parsed;
for(const [project,sha,file,line,raw,present] of rows){
 if(!/^[\w.-]+--[\w.-]+$/.test(project))throw Error();
 const key=project+'/'+file;
 if(last!==key){
   const files=require('../bin/files')(path.join(process.argv[3],'data',project));
   const source=files.read('repo/'+file);
   const scoped=require('../bin/files')(path.join(process.argv[3],'data',project,'repo'));
   parsed=links(file,source,scoped.exists);
   last=key;
 }
 projects.add(project);docs.add(key);
 const hit=parsed.find(r=>r.line===line&&r.raw===raw);
 totals[!hit?'unparsed':present?(hit.ok?'correctPresent':'falseAlarm'):(hit.ok?'missed':'correctMissing')]++;
}
console.log(JSON.stringify({projects:projects.size,documents:docs.size,links:rows.length,...totals},null,2));
