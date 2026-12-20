// Build only. Include only the reviewed read-only rule modules.
const fs=require('node:fs');
const read=name=>fs.readFileSync(__dirname+'/../bin/'+name+'.js','utf8');
const modules='integration-review client-profiles tree-review kiro-policy project-formats publication client-formats hook-review scoped-review ts-options ts-review guidance compatibility instruction-advice config-advice client-review rule-docs plugin-review agent-config review npm-options adapters audit cargo context config document ecosystems inspect links policy readiness scopes script-evidence shell-flow'.split(' ');
const cli=read('check');
function section(start,end){
 const a=cli.indexOf(start),b=cli.indexOf(end,a+1);
 if(a<0||b<=a||cli.lastIndexOf(start)!==a)throw Error('Review scan boundaries: '+start);
 return cli.slice(a,b);
}
function nativeModule(name){
 const source=read(name);
 const port={
  config:['function stripComments(', 'module.exports=', "function stripComments(text){return _io('jsonc',text);}"],
  links:['function resolve(', 'function links(', "function resolve(file,raw){try{return _io('link:'+file,decodeURIComponent(raw))||null;}catch{return null;}}"]
 }[name];
 if(!port)return source;
 const [start,end,fn]=port;
 const i=source.indexOf(start),j=source.indexOf(end,i);
 if(i<0||j<=i)throw Error('Review native port '+name);
 return source.slice(0,i)+fn+'\n'+source.slice(j);
}
const body=[
 '"use strict";(function(){const modules=Object.create(null);',
 ...modules.map(m=>'modules["./'+m+'"]=function(module,exports,require){\n'+nativeModule(m)+'\n};'),
 fs.readFileSync(__dirname+'/runtime.js','utf8'),
 section('function findPrTemplate','// Inspect the root'),
 section('const supported =','if (selection.length >'),
 section('const files=require','let delta;').replace('await pendingEnv',"_io('env','')"),
 'let delta;',
 section('const grade =','if(reportOnly)return report;'),
 'return JSON.stringify(report);})()'
].join('\n');
new Function(body);
process.stdout.write(body);
