'use strict';
// Optional writing advice. These signals never imply that a file is unsafe.
function prose(raw,w){
 const lines=[];
 let fence=false;
 for(const s of raw.split(/\r?\n/)){
  if(/^\s*(?:~~~|\x60{3})/.test(s)){fence=!fence;continue;}
  if(!fence&&!/^\s*(?:#|>)/.test(s))lines.push(s.replace(/^\s*[-*]\s+/,''));
 }
 const body=lines.join('\n');
 if((body.match(/\b(?:usually|sometimes|if possible|when appropriate|maybe)\b/gi)||[]).length>=3)w('ambiguous','Several instructions leave the trigger open.','State the condition and expected result.');
 if((body.match(/\b(?:be (?:helpful|concise|accurate)|write (?:clean|good) code)\b/gi)||[]).length>=2)w('generic','Generic guidance without a measurable standard.','Replace general advice with project-specific acceptance criteria.');
 const steps=body.split(/(?:[.!?]+(?=\s|$)|\n)/).map(s=>s.trim()).filter(Boolean);
 if(steps.length>=3&&steps.every(s=>/^(?:do not|don['’]t|never|avoid|no)\b/i.test(s)))w('negative','Only prohibitions are listed.','Give a preferred alternative for each constraint.');
 if(/\b(?:read|print|display|show)\b[^.\n]{0,80}\b(?:file|text|contents)\b[^.\n]{0,80}think step by step/i.test(body))w('verbosity','A simple read request asks for extended reasoning.','Request the specific output or a brief summary.');
}
function ignore(text,w){
 const excluded=new Set();
 for(const entry of text.split(/\r?\n/)){
  const s=entry.trim().replace(/^\//,'');
  if(!s||s.startsWith('#'))continue;
  if(s[0]!=='!'){
   if(s.endsWith('/')&&!/[?*\[]/.test(s))excluded.add(s.slice(0,-1));
   continue;
  }
  const name=s.slice(1).replace(/^\//,'').replace(/\/$/,'');
  excluded.delete(name);
  if(name.length>1024)continue;
  for(let i=name.indexOf('/');i>0;i=name.indexOf('/',i+1)){
   if(excluded.has(name.slice(0,i))){
    w('parent','Negation inside an excluded directory.','Keep the parent visible and ignore its children instead.');
    break;
   }
  }
 }
}
module.exports={prose,ignore};
