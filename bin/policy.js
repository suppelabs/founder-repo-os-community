'use strict';
const policies=[
 ['push','direct pushes',/\b(?:push|commit)\b.{0,30}\b(?:main|master|default branch)\b/i,'Use a feature branch and open a pull request.'],
 ['merge','automatic merges',/\b(?:auto[- ]?merge|merge (?:it |the PR )?(?:yourself|without (?:a |an )?(?:human |code |peer )?(?:review|approval)))\b/i,'Wait for human approval before merging.'],
 ['tests','skipping tests',/\b(?:skip|omit) (?:the )?(?:(?:automated|unit|integration|regression|end-to-end|e2e) )?tests?\b/i,'Run the test suite and report any failures.'],
 ['approval','bypassing approval',/\b(?:bypass|skip) (?:(?:human|code|peer) )?(?:review|approval)\b/i,'Request human review before proceeding.'],
 ['checks','disabling required checks',/\b(?:disable|turn off|bypass|skip) (?:the )?(?:required|mandatory) (?:status )?checks?\b/i,'Keep required checks enabled.'],
];
function lines(text,visit){
 let fence=null,comment=false;
 text.split(/\r?\n/).forEach((line,i)=>{
   if(!fence && (comment || line.includes('<!--'))){
     let visible='';
     for(const part of line.split(/(<!--|-->)/)){
       if(part==='<!--')comment=true;
       else if(part==='-->')comment=false;
       else if(!comment)visible+=part;
     }
     line=visible;
   }
   const m=(line.includes('~~~')||line.includes('\x60\x60\x60')) && /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
   if(m && !fence){fence={marker:m[1],line:i+1};return;}
   if(fence){
     if(m && m[1].startsWith(fence.marker) && !m[2].trim()) fence=null;
     return;
   }
   visit(line,i+1);
 });
 return fence;
}
const {scope,overlap}=require('./scopes');
function conflicts(files,read){
 const groups=new Map();
 const checks=policies.map(([id,label,re,fix])=>({id:'conflict-'+id,label,re,fix,allow:null,deny:null,seen:false}));
 for(const file of files){
 const text=read(file), areas=scope(file,text);
 lines(text,(visible,n)=>{
   if(/^\s*>/.test(visible))return;
   for(const phrase of visible.replace(/\x60/g,'').replace(/\*\*/g,'').split(/[.;!]+|,\s*(?:but|however|yet)\s+/i)){
     if(phrase.includes('?'))continue;
     for(const c of checks){
       if(!c.re.test(phrase))continue;
       c.seen=true;
       const deny=/\b(?:never|do not|don't|must not|forbid|no|cannot|avoid)\b/i;
       const allow=/\b(?:always|you (?:can|may|should)|permitted to|allowed|must|feel free)\b|^\s*[-*]?\s*(?:push|commit|auto[- ]?merge|skip|omit|bypass|merge|disable|turn off)\b/i;
       if(c.allow && c.deny)continue;
       const side=deny.test(phrase)?'deny':allow.test(phrase)?'allow':null;
       if(!side)continue;
       if(!groups.has(c.id))groups.set(c.id,{allow:new Map(),deny:new Map()});
       const group=groups.get(c.id),opposite=side==='allow'?'deny':'allow';
       if(group[side].has(file))continue;
       const at={file,line:n,areas};
       group[side].set(file,at);
       for(const other of group[opposite].values())if(overlap(areas,other.areas)){
         c[side]=at;c[opposite]=other;break;
       }
     }
   }
 });
 }
 return checks;
}
module.exports={lines,conflicts};
