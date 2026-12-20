'use strict';
// Conservative overlap for literal directory prefixes. Uncertain globs are never dismissed.
function scope(file,text){
 const local=/^(.+)\/AGENTS\.md$/i.exec(file)?.[1];
 if(local)return [local.toLowerCase()+'/'];
 const front=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
 if(!front||/^alwaysApply:\s*true\s*$/im.test(front))return [''];
 const field=/^(?:globs|applyTo|paths):[ \t]*(.*)$/im.exec(front);
 if(!field)return [''];
 const raw=field[1].trim()||front.slice(field.index+field[0].length).match(/^(?:\r?\n[ \t]+-[ \t]+[^\n]+)+/)?.[0]?.trim().replace(/^\s*-\s+/gm,',').slice(1);
 if(!raw||raw.length>2048)return [''];
 const roots=raw.replace(/^\[|\]$/g,'').split(',');
 if(roots.length>16)return [''];
 return roots.map(g=>{
   const s=g.trim().replace(/^['"]|['"]$/g,'').replace(/^\.\//,'');
   if(!s||/[!{}[\]\\]|(^|\/)\.\.(\/|$)/.test(s))return '';
   const parts=s.split('/');parts.pop();
   const prefix=[];
   for(const p of parts){
     if(!/^[\w.-]+$/.test(p))break;
     prefix.push(p.toLowerCase());
   }
   return prefix.length?prefix.join('/')+'/':'';
 });
}
function overlap(a,b){
 return a.some(x=>b.some(y=>x.startsWith(y)||y.startsWith(x)));
}
function discover(files,tools){
 const paths=[];
 if(tools.includes('copilot')){
   const dir='.github/instructions';
   for(const n of files.listDir(dir).sort().filter(f=>f.endsWith('.instructions.md')).slice(0,40))paths.push(dir+'/'+n);
 }
 return paths;
}
module.exports={scope,overlap,discover};
