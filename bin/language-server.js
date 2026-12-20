#!/usr/bin/env node
'use strict';
const {location,diagnostics}=require('./live');
const docs=new Map();
let buffer=Buffer.alloc(0),shutdown=false,ready=false;
function send(data){
 const body=JSON.stringify({jsonrpc:'2.0',...data});
 process.stdout.write('Content-Length: '+Buffer.byteLength(body)+'\r\n\r\n'+body);
}
const publish=(uri,items)=>send({method:'textDocument/publishDiagnostics',params:{uri,diagnostics:items}});
function handle({id,method,params}){
 if(method==='exit')return process.exit(shutdown?0:1);
 if(method==='initialize'&&!ready){
  ready=true;
  return send({id,result:{capabilities:{textDocumentSync:{openClose:true,change:1}}}});
 }
 if(!ready||shutdown){
  if(id!==undefined)send({id,error:{code:-32002,message:'Server inactive'}});
  return;
 }
 if(method==='shutdown'){shutdown=true;return send({id,result:null});}
 if(id!==undefined)return send({id,error:{code:-32601,message:'Unsupported method'}});
 const d=params?.textDocument;
 if(typeof d?.uri!=='string'||!location(d.uri))return;
 if(method==='textDocument/didClose'){docs.delete(d.uri);publish(d.uri,[]);}
 else if(method==='textDocument/didOpen'||method==='textDocument/didChange'){
  const text=method==='textDocument/didOpen'?d.text:params.contentChanges?.at(-1)?.text;
  if(typeof text!=='string'||text.length>262144||(!docs.has(d.uri)&&docs.size>=64)){
   docs.delete(d.uri);publish(d.uri,[]);
  }else docs.set(d.uri,text);
 }else return;
 for(const [uri,items] of diagnostics(docs))publish(uri,items);
}
process.stdin.on('data',chunk=>{
 buffer=Buffer.concat([buffer,chunk]);
 while(buffer.length){
  const split=buffer.indexOf('\r\n\r\n');
  if(split<0){if(buffer.length>8192)process.exit(2);return;}
  const size=Number(/^Content-Length: *(\d+)\r?$/im.exec(buffer.subarray(0,split).toString('ascii'))?.[1]);
  if(split>8192||!Number.isSafeInteger(size)||size<1||size>2097152)process.exit(2);
  const end=split+4+size;
  if(buffer.length<end)return;
  try{handle(JSON.parse(buffer.subarray(split+4,end).toString()));}
  catch{send({id:null,error:{code:-32700,message:'Invalid message'}});}
  buffer=buffer.subarray(end);
 }
});
