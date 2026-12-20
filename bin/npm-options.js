'use strict';
// Only presentation options. Never remove a workspace, prefix, optional-run
// switch or argument after the script name. No shell evaluation.
const flag=String.raw`(?:-s|--silent|--quiet|--loglevel(?:=|[ \t]+)(?:silent|error|warn|notice|http|info|verbose|silly))[ \t]+`;
const prefix=new RegExp(String.raw`\bnpm[ \t]+(?:${flag}){0,8}(run(?:-script)?)[ \t]+(?:${flag}){0,8}(?=[\w:@./+"'])`,'g');
module.exports=line=>line.includes('npm')?line.replace(prefix,'npm $1 '):line;
