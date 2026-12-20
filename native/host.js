'use strict';
const fs=require('node:fs');
function read(n){
 const data=Buffer.alloc(n);
 for(let i=0;i<n;){
  const k=fs.readSync(0,data,i,n-i,null);
  if(!k)throw Error('Incomplete frame');
  i+=k;
 }
 return data;
}
function receive(){return read(read(4).readUInt32LE()).toString();}
function send(s){
 const data=Buffer.from(s),size=Buffer.alloc(4);
 size.writeUInt32LE(data.length);
 for(const buf of [size,data]){
  for(let i=0;i<buf.length;)i+=fs.writeSync(1,buf,i,buf.length-i);
 }
}
function io(op,name){send(op);send(name);return receive();}
const result=require('node:vm').runInNewContext(receive(),{_io:io},{codeGeneration:{strings:false,wasm:false}});
send('result');send(result);
