'use strict';
// Preserve offsets while reading VS Code JSON with comments. Never evaluate values.
function stripComments(text){
 const out=text.split('');
 let quoted=false;
 for(let i=0;i<text.length;i++){
   if(quoted && text[i]==='\\'){i++;continue;}
   if(text[i]==='"'){quoted=!quoted;continue;}
   if(quoted || text[i]!=='/')continue;
   const kind=text[i+1];
   if(kind!=='/' && kind!=='*')continue;
   const start=i;
   if(kind==='/'){
     while(i<text.length && !/[\n\r]/.test(text[i]))i++;
   }else{
     i=text.indexOf('*/',i+2);
     if(i<0)throw Error('Unclosed comment');
     i+=2;
   }
   for(let j=start;j<i;j++)if(!/[\n\r]/.test(text[j]))out[j]=' ';
   i--;
 }
 return out.join('');
}
module.exports=function parse(text,key,comments){
 const clean=comments?stripComments(text):text;
 const value=JSON.parse(clean);
 // Scan validated JSON tokens. Do not locate a server by arbitrary value matches.
 const tokens=/"(?:\\.|[^"\\])*"|[{}\[\]]|\n/g;
 const locations=new Map();
 let duplicates=false,depth=0,inside=false,next=false,line=1;
 for(const m of clean.matchAll(tokens)){
   const t=m[0];
   if(t==='\n'){line++;continue;}
   if(t==='{'||t==='['){
     if(depth===1)inside=next && t==='{';
     next=false;depth++;continue;
   }
   if(t==='}'||t===']'){
     if(--depth===1)inside=false;
     next=false;continue;
   }
   if(depth>2)continue;
   let end=m.index+t.length;
   while(/\s/.test(clean[end]||''))end++;
   if(clean[end]!==':'){next=false;continue;}
   const name=JSON.parse(t);
   next=depth===1 && name===key;
   if(inside && depth===2){if(locations.has(name))duplicates=true;locations.set(name,line);}
 }
 return {map:value?.[key],locations,duplicates};
};
