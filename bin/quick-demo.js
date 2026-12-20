'use strict';
// In-memory editor demo. No folder, network, child process or temporary file.
const {diagnostics}=require('./live');
const uri='file:///example/AGENTS.md';
const pkg='file:///example/package.json';
const manifest=JSON.stringify({scripts:{test:'node --test'}});
function check(name){
 const text='Run npm run '+name+' before merging.';
 return diagnostics(new Map([[uri,text],[pkg,manifest]])).get(uri);
}
const before=check('smoke'),after=check('test');
if(before[0]?.code!=='agent-commands'||after.length)throw Error('Demo check failed');
console.log([
 'Founder Repo Check · sample project',
 '1. AGENTS.md says “npm run smoke”.',
 '2. '+before[0].message,
 '3. Change the guide to “npm run test”. That script is listed in package.json.',
 'Result · 1 missing script → 0. No tests were run. No files changed.',
 'Next · open your project folder in a terminal and run founder-repo-check --start'
].join('\n'));
