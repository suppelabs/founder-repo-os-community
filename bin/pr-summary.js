'use strict';
// Never interpolate file paths, diagnostics or other repository-controlled text.
module.exports=(audit,diagnostics)=>{
 const failed=audit.filter(x=>x.status==='fail');
 const tips=new Map([
  ['agent-commands','Correct missing scripts or test paths in AI instructions.'],
  ['test','Check that the configured test command runs real tests.'],
  ['build','Verify the build command against the project manifest.']
 ]);
 const skip=audit.filter(x=>x.status==='skipped').length;
 const out=['','### Repository review','',failed.length+' audit checks failed · '+skip+' skipped · '+diagnostics.length+' diagnostics'];
 for(const [id,tip] of tips)if(failed.some(x=>x.id===id))out.push('- '+tip);
 if(failed.length||diagnostics.length)out.push('- Run `founder-repo-check . --explain` locally for file details.');
 if(skip)out.push('- Check skipped items manually before approval.');
 return out.join('\n');
};
