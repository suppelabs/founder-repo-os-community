#!/usr/bin/env node
'use strict';
// Local JSONL reports. No shell, no writes, one fresh scan per request.
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const scan=require('./check');
async function start(args,mode){
const stream=mode==='--stream', repeat=mode==='--repeat';
const {once}=require('node:events');
const apple=args[0]==='--apple-git';
if(apple)args.shift();
let binary='git';
try{
 if(repeat && !args.length)args.push('.');
 if((repeat && args.length!==1) || (stream?args.length:!args.length) || args.some(x=>x.startsWith('-')))throw Error();
 const roots=args.map(x=>mode?path.resolve(x):fs.realpathSync(x));
 if(roots.some(x=>!fs.statSync(x).isDirectory()))throw Error();
 if(apple){
   if(process.platform!=='darwin')throw Error();
   const git=execFileSync('/usr/bin/xcrun',['--find','git'],{
     cwd:'/',encoding:'utf8',timeout:10000,stdio:['ignore','pipe','pipe'],
     env:{PATH:'/usr/bin:/bin'}
   }).trim();
   if(!/^\/(?:Applications\/Xcode[^/:]*\.app\/Contents\/Developer|Library\/Developer\/CommandLineTools)\/usr\/bin\/git$/.test(git))throw Error();
   fs.accessSync(git,fs.constants.X_OK);
   binary=git;
 }
 async function send(root){
   const report=await scan(root,binary);
   if(!process.stdout.write(JSON.stringify(report)+'\n'))await once(process.stdout,'drain');
 }
 if(stream || repeat){
   const input=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity});
   try{
     if(repeat){
       await scan(roots[0],binary,true);
       console.error('Press Enter to check again or q to quit.');
     }
     for await(const line of input){
       if(repeat){
         if(line.trim()==='q')break;
         if(!line.trim())await scan(roots[0],binary,true);
         continue;
       }
       const name=JSON.parse(line);
       if(typeof name!=='string'||!name||name.includes('\0'))throw Error();
       const root=path.resolve(name);
       if(!fs.statSync(root).isDirectory())throw Error();
       await send(root);
     }
   }finally{input.close();process.stdin.pause();}
 }else for(const root of roots)await send(root);
}catch{
 console.error('Incomplete scan. Check paths, JSON input and Git selection.');
 process.exitCode=2;
}
}
module.exports={start};
if(require.main===module)start(process.argv.slice(2));
