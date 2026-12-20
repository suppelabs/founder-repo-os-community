'use strict';
// Pass a trusted, previously installed compiler. No repository imports.
const ts=require(process.argv[2]);
if(ts.version!=='6.0.3')throw Error('Use TypeScript 6.0.3 for this snapshot.');
const skip=new Set('all init version project charset noImplicitUseStrict out keyofStringsOnly suppressExcessPropertyErrors suppressImplicitAnyIndexErrors noStrictGenericChecks importsNotUsedAsValues preserveValueImports'.split(' '));
const fields={};
for(const o of ts.optionDeclarations){
 if(o.isCommandLineOnly||skip.has(o.name))continue;
 const kind=o.type instanceof Map?'choice':o.type;
 if(!['boolean','string','number','list','object','choice'].includes(kind))throw Error(o.name);
 (fields[kind]??=[]).push(o.name);
}
console.log("'use strict';\n// Option names and types from TypeScript "+ts.version+". Regenerate with benchmark/retest/typescript-options.js.");
console.log('module.exports={');
for(const [kind,names] of Object.entries(fields)){
 const sorted=names.sort();
 console.log(" "+kind+":["+sorted.map(JSON.stringify).join(',')+"],");
}
console.log('};');
