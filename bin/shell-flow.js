'use strict';
// Evaluate a bounded AND/OR list under success and one-failure-at-a-time.
// Unsupported syntax never receives affirmative static evidence.
function parse(text){
 const tokens=text.split(/(&&|\|\||[();])/).map(t=>t.trim()).filter(Boolean);
 if(tokens.length>128 || /[\x60\\\n<>#]|(^|\s)(?:if|then|fi|for|while|case|eval|exec|set|trap|function)(?:\s|$)/.test(text))return;
 let pos=0,work=0;
 function sequence(depth){
   if(depth>10)throw Error();
   const list=[];
   let op=';';
   while(pos<tokens.length){
     const t=tokens[pos++];
     let item;
     if(t==='('){
       const inside=sequence(depth+1);
       if(tokens[pos++]!==')')throw Error();
       item={inside};
     }else if(/[&|;()]/.test(t))throw Error();
     else if(/^exit(?:\s+(?:\$\?|\d{1,9}))?$/.test(t)){
       const code=t.split(/\s+/)[1];
       item={exit:true,ok:!code||code==='$?'?null:Number(code)%256===0};
     }else if(/^(?:false|true|:)$/.test(t))item={ok:t!=='false'};
     else if(/^(?:echo|printf)(?:\s|$)/.test(t) && !t.includes('$'))item={ok:true};
     else if(/^exit\b/.test(t)||t.includes('$'))throw Error();
     else item={cmd:t,index:++work};
     list.push({op,item});
     if(pos===tokens.length||tokens[pos]===')')break;
     op=tokens[pos++];
     if(![';','&&','||'].includes(op))throw Error();
     if(pos===tokens.length||tokens[pos]===')'){
       if(op!==';')throw Error();
       break;
     }
   }
   if(!list.length)throw Error();
   return list;
 }
 try{
   const list=sequence(0);
   if(pos===tokens.length && work<=32)return {list,work};
 }catch{return;}
}
module.exports=function flow(text,inspect,states){
 const plan=parse(text);
 if(!plan)return null;
 const {empty,runnable,invalid}=states;
 const reached=new Set();
 function run(list,fail,ok=true){
   for(const {op,item} of list){
     if((op==='&&'&&!ok)||(op==='||'&&ok))continue;
     if(item.inside)ok=run(item.inside,fail,ok);
     else if(item.exit)return item.ok??ok;
     else if(item.cmd){
       const state=inspect(item.cmd);
       if(state===empty){ok=true;continue;}
       if(state!==runnable)throw {state};
       reached.add(item.index);
       ok=item.index!==fail;
     }else ok=item.ok;
   }
   return ok;
 }
 try{
   if(!run(plan.list,0))return invalid;
   if(!reached.size)return empty;
   const normal=[...reached];
   for(const id of normal){
     const n=reached.size;
     const masked=run(plan.list,id);
     if(reached.size!==n)return null; // alternate runner, result depends on intent
     if(masked)return 'Remove the forced success and propagate test failures.';
   }
   return runnable;
 }catch(error){if(Object.hasOwn(error,'state'))return error.state;throw error;}
};
