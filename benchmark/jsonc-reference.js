'use strict';
// Reference package belongs to the disposable benchmark harness, never the product.
const base=require('node:path').resolve(process.argv[2],'extra/node_modules/jsonc-parser');
const ref=require(base);
const parse=require('../bin/config');
const rows=[];
for(const eol of ['\n','\r\n'])for(const note of ['','/* note */','// documentation\n','/* first\nsecond */\n']){
 for(const key of ['x','string//name','quote"here','2','a\\b','é','a/*b*/']){
  const k=JSON.stringify(key);
  const parts=['{','"name":'+k+',',note+'"servers":{',note+k+':{"command":"a//b","args":["/* literal */","\\""]}', '}', '}'];
  const s=parts.join(eol);
  for(const sample of [s,s.slice(0,-1),s+'/*',s+' // trailing',s.replace('"command":','"command" /* c */ :')]){
   const errors=[];
   const tree=ref.parseTree(sample,errors,{allowTrailingComma:false,disallowComments:false});
   let actual;
   try{actual=parse(sample,'servers',true);}catch{}
   const valid=errors.length===0;
   const node=valid && ref.findNodeAtLocation(tree,['servers',key]);
   const line=node?sample.slice(0,node.parent.children[0].offset).split('\n').length:null;
   const same=valid===Boolean(actual) && (!valid || (line===actual.locations.get(key) &&
     JSON.stringify(ref.getNodeValue(node))===JSON.stringify(actual.map[key])));
   rows.push({case:rows.length,valid,line,same});
  }
 }
}
console.log(JSON.stringify({reference:require(base+'/package.json').version,rows}));
if(rows.some(r=>!r.same))process.exitCode=1;
