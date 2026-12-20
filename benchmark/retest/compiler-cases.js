'use strict';
// Test fixture generation is independent of the diagnostic lookup table.
const assert=require('node:assert/strict');
const ts=require(process.argv[2]);
const excluded=new Set('all init version project charset noImplicitUseStrict out keyofStringsOnly suppressExcessPropertyErrors suppressImplicitAnyIndexErrors noStrictGenericChecks importsNotUsedAsValues preserveValueImports'.split(' '));
const rows=[];
for(const opt of ts.optionDeclarations){
 const key=opt.name;
 if(opt.isCommandLineOnly||excluded.has(key))continue;
 const good=opt.type instanceof Map?[...opt.type.keys()].at(-1):({boolean:true,number:2,object:{'@app/*':['./src/*']},list:[],string:'example'})[opt.type];
 const bad=opt.type==='boolean'?'false':false;
 function errors(v){return ts.convertCompilerOptionsFromJson({[key]:v},'.').errors.map(e=>e.code);}
 const codes=errors(bad);
 assert.equal(errors(good).length,0,key);
 assert(codes.length,key);
 rows.push({key,good,bad,codes});
}
console.log(JSON.stringify(rows));
