'use strict';
// Static checks on local copies of public dependency configurations, no imports from them.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ts=require(process.argv[2]),check=require('../../bin/ts-review');
const rows=[],seen=new Set();
for(const name of fs.readFileSync(0,'utf8').split('\0').filter(Boolean)){
 const rel=path.relative(process.cwd(),fs.realpathSync(name));
 if(!/^(tools|extra)\//.test(rel)||fs.lstatSync(name).isSymbolicLink()||fs.statSync(name).size>524288)continue;
 const contents=fs.readFileSync(name,'utf8'),digest=crypto.createHash('sha256').update(contents).digest('hex');
 if(seen.has(digest))continue;
 seen.add(digest);
 const file='tsconfig.json',parsed=ts.parseConfigFileTextToJson(file,contents);
 if(parsed.error||!parsed.config){rows.push({digest,skipped:true});continue;}
 const flags=src=>{const out=[];check(file,src,id=>out.push(id));return out;};
 const errors=opts=>ts.convertCompilerOptionsFromJson(opts,'.').errors.map(e=>e.code);
 const opts=parsed.config.compilerOptions||{},original=flags(contents);
 const key=['strict','noImplicitAny','skipLibCheck','noEmit','declaration','module','target'][parseInt(digest.slice(0,4),16)%7];
 const invalid={...opts,[key]:{invalid:true}};
 const bad=flags(JSON.stringify({...parsed.config,compilerOptions:invalid}));
 const goodCodes=errors(opts),badCodes=errors(invalid);
 rows.push({digest,original,goodCodes,key,newCompilerError:badCodes.length>goodCodes.length,newFinding:!original.includes('ts-option-'+key)&&bad.includes('ts-option-'+key)});
}
console.log(JSON.stringify(rows,null,2));
