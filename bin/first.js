#!/usr/bin/env node
'use strict';
// Keep the first view short. Never run commands suggested by project files.
const scan=require('./check');
const args=process.argv.slice(2);
const feedback=args[0]==='--feedback';
if(feedback) args.shift();
if(args.length>1||args[0]?.startsWith('-')){
 console.error('Usage: frc-start [--feedback] [project-directory]');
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
 if(feedback || (process.stdout.isTTY && !process.env.CI)){
  console.log('Optional: report a completed check or compare setup options. Nothing sent by the scanner.');
  console.log('https://www.founderrepoos.com/#check-complete');
 }
}).catch(()=>{console.error('Cannot review this folder. Check the directory and read access.');process.exitCode=2;});
