'use strict';
// Validate explicit local declarations only. Never resolve extends or import plugins.
const options=require('./ts-options');
const shape=new Map(Object.entries(options).flatMap(([kind,names])=>names.map(name=>[name,kind])));
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const strings=x=>Array.isArray(x)&&x.every(s=>typeof s==='string');
function valid(k,v,kind){
 if(kind==='choice')return typeof v==='string';
 if(kind==='list')return k==='plugins'?Array.isArray(v)&&v.every(item=>record(item)&&typeof item.name==='string'):strings(v);
 if(kind==='object')return record(v)&&Object.values(v).every(strings);
 return typeof v===kind;
}
module.exports=function inspectTS(file,raw,add){
 let c;
 try{c=require('./compatibility').parse(raw.replace(/^\uFEFF/,''));}catch{
  return add('ts-syntax',file,null,'Cannot read JSON with comments.','Check file size, comments, commas and delimiters.');
 }
 function issue(key,cause,fix){add('ts-'+key,file,null,cause,fix);}
 if(!record(c))return issue('root','The configuration is not an object.','Use a JSON object at the root.');
 for(const k of ['files','include','exclude'])if(c[k]!=null&&!strings(c[k]))issue(k,k+' needs a list of paths.','Use a JSON array of strings.');
 if(c.extends!=null&&typeof c.extends!=='string'&&!strings(c.extends))issue('extends','Unexpected base configuration.','Use a path or a list of paths.');
 if(c.references!=null&&(!Array.isArray(c.references)||c.references.some(r=>!record(r)||!r.path||typeof r.path!=='string')))issue('references','Invalid project reference.','Use objects with a nonempty path.');
 const o=c.compilerOptions;
 if(o==null)return;
 if(!record(o))return issue('options','Invalid compilerOptions container.','Use an object with named settings.');
 for(const key of Object.keys(o)){
  const kind=shape.get(key),v=o[key];
  if(!kind||v==null||valid(key,v,kind))continue;
  const expected=kind==='choice'?'a named string value':kind==='list'?(key==='plugins'?'a list of named plugin objects':'a string array'):kind==='object'?'a map of string arrays':'a '+kind;
  issue('option-'+key,'compilerOptions.'+key+' expects '+expected+'.','Check the value type against your installed TypeScript version.');
 }
 if(o.sourceMap===true&&o.inlineSourceMap===true)issue('maps','Two source map modes selected.','Choose inline or separate maps.');
 if(o.noEmit===true&&o.emitDeclarationOnly===true)issue('emit','Declaration output requested with output disabled.','Check whether this configuration should emit declarations.');
 if(o.composite===true&&o.declaration===false)issue('composite','Composite project disables declarations.','Enable declarations or disable composite mode.');
 if(o.exactOptionalPropertyTypes===true&&o.strictNullChecks===false)issue('nullability','Exact optional properties require strict null checks.','Review these options together.');
 if(o.emitDecoratorMetadata===true&&o.experimentalDecorators===false)issue('decorators','Metadata output requires legacy decorators.','Check your decorator model.');
};
