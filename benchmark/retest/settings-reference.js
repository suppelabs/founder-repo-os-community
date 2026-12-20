'use strict';
// Supply a local copy of https://json.schemastore.org/claude-code-settings.json.
// Only single-value boolean and enum fields are part of this comparison.
const fs=require('node:fs');
const {settings}=require('../../bin/plugin-review');
const schema=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const rows=[];
for(const [key,field] of Object.entries(schema.properties)){
 const valid=field.type==='boolean'?[true,false]:field.enum;
 if(!Array.isArray(valid)||!valid.length)continue;
 const examples=valid.concat(field.type==='boolean'?['false',0]:['NOT_AN_OPTION',false]);
 for(const [index,value] of examples.entries()){
  let warned=false;
  settings({[key]:value},()=>{warned=true;});
  rows.push({key,index,expected:index>=valid.length,warned});
 }
}
console.log(JSON.stringify(rows,null,2));
