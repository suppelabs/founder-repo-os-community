'use strict';
const path=require('node:path');
const {lines}=require('./policy');
// Treat documentation links as repository-relative POSIX paths even on Windows.
function resolve(file,raw){
 try{
   const target=decodeURIComponent(raw);
   if(/[\0-\x1f\\:]|^\//.test(target))return null;
   const dest=path.posix.join(path.posix.dirname(file),target);
   if(dest==='..'||dest.startsWith('../')||path.win32.isAbsolute(dest))return null;
   return dest.replace(/\/$/,'')||'.';
 }catch{return null;}
}
function links(file,text,exists){
 const found=[];

 lines(text,(line,n)=>{
   if(found.length>=2048||!line.includes(']')||!line.includes('('))return;
   const prose=line.replace(/\x60[^\x60]*\x60/g,'');
   for(const match of prose.matchAll(/\]\(\s*(?:<([^>\n]+)>|((?:[^()\s]|\([^()\n]*\))+))(?:[ \t]+["'][^"']*["'])?\s*\)/g)){
     const raw=(match[1]||match[2]).split(/[?#]/)[0];
     if(!raw||/^(?:[a-z][\w+.-]*:|\/)/i.test(raw))continue;
     const dest=resolve(file,raw);
     found.push({raw,line:n,ok:dest!==null && exists(dest)});
     if(found.length>=2048)break;
   }
 });
 return found;
}
module.exports={resolve,links};
