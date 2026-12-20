'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {constants}=require('node:fs');
const names=/^(?:AGENTS\.md|CLAUDE\.md|GEMINI\.md|AI_AGENT_RULES\.md|README\.md|package\.json)$/i;
const skip=/^(?:\..*|node_modules|dist|build|target|vendor|coverage|out)$/i;
async function collect(roots,stale=()=>false){
 const queue=[],files=new Map();
 let remaining=8*1024*1024,skipped=0,entries=0;
 for(const root of roots){
  try{if((await fs.lstat(root)).isDirectory())queue.push([root,await fs.realpath(root)]);else skipped++;}
  catch{skipped++;}
 }
 while(queue.length&&!stale()){
  const [dir,physical]=queue.shift();
  try{
   if(await fs.realpath(dir)!==physical){skipped++;continue;}
   const listing=await fs.opendir(dir);
   for await(const entry of listing){
    if(stale()||++entries>20000||files.size>=512)return {files,skipped:skipped+1};
    const name=entry.name,file=path.join(dir,name);
    if(entry.isDirectory()&&!skip.test(name)){queue.push([file,path.join(physical,name)]);continue;}
    if(!entry.isFile()||!names.test(name))continue;
    try{
     if(await fs.realpath(file)!==path.join(physical,name)){skipped++;continue;}
     const fd=await fs.open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0)|(constants.O_NONBLOCK||0));
     try{
      const meta=await fd.stat();
      if(!meta.isFile()||meta.size>Math.min(remaining,262144)){skipped++;continue;}
      const buf=Buffer.alloc(meta.size+1);
      const {bytesRead}=await fd.read(buf,0,buf.length,0);
      if(bytesRead!==meta.size){skipped++;continue;}
      remaining-=bytesRead;
      files.set(file,buf.toString('utf8',0,bytesRead));
     }finally{await fd.close();}
    }catch{skipped++;}
   }
  }catch{skipped++;}
 }
 return {files,skipped};
}
module.exports={collect};
