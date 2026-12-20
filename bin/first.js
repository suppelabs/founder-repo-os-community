#!/usr/bin/env node
'use strict';
// Keep the first view short. Never run commands suggested by project files.
const scan=require('./check');
const args=process.argv.slice(2);
if(args.length>1||args[0]?.startsWith('-')){
 console.error('Usage: frc-start [project-directory]');
 process.exitCode=2;
}else scan(args[0]||'.','git').then(({score,diagnostics,readiness})=>{
 const rank=d=>/^(mcp-|claude-|agent-trust|hook-|codex-access|kiro-auto|env$)/.test(d.id)?0:/^(agent-commands|conflict-|stack-)/.test(d.id)?1:2;
 const ordered=[...diagnostics].sort((a,b)=>rank(a)-rank(b));
 console.log('Readiness '+score+'/100 · '+readiness.stack+' · '+ordered.length+' findings');
 const seen=new Set();
 for(const d of ordered){
  if(seen.has(d.id))continue;
  seen.add(d.id);
  console.log(seen.size+'. '+(d.file?JSON.stringify(d.file)+(d.line?' line '+d.line:'')+' · ':'')+d.cause);
  if(d.fix&&d.fix!==d.cause)console.log('   '+d.fix);
  if(seen.size===3)break;
 }
 if(!seen.size)console.log(readiness.recommendation);
 console.log('Read-only review. Run founder-repo-check in the project for the full report.');
}).catch(()=>{console.error('Cannot review this folder. Check the directory and read access.');process.exitCode=2;});
