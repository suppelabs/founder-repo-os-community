'use strict';
// Distribution constraints are distinct from local validity. Never infer ownership.
const markets=new Set(('claude-code-marketplace claude-code-plugins claude-plugins-official anthropic-marketplace anthropic-plugins agent-skills anthropic-agent-skills life-sciences knowledge-work-plugins claude-for-legal claude-for-financial-services financial-services-plugins first-party-plugins claude-tag-plugins claude-community claude-plugins-community healthcare').split(' '));
module.exports=({read,exists})=>{
 const result=[];
 for(const kind of ['plugin','marketplace']){
  const file='.claude-plugin/'+kind+'.json';
  if(!exists(file))continue;
  let m;
  try{m=JSON.parse(read(file));}catch{continue;}
  if(typeof m?.name!=='string'||!m.name.trim())continue;
  const note=(id,cause)=>result.push({id,file,cause});
  if(kind==='marketplace'){
   if(markets.has(m.name))note('market-origin','Reserved marketplace name. Verify the official source before distributing.');
   continue;
  }
  if(/^(?:(?:claude|anthropic|anthropics|cc-plugin)-|(?:claude|anthropic|anthropics)$)/i.test(m.name)||/(?:claude|anthropic)-official|official-(?:claude|anthropic)/i.test(m.name))
   note('plugin-publish-name','Check reserved names before using plugin init or tag. Local loading may still work.');
  if(![m.description,m.version].every(v=>typeof v==='string'&&v.trim()))
   note('plugin-publish-details','Consider a description and a version for distribution. Check external version management first.');
 }
 return result;
};
