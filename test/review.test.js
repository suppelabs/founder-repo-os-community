'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'frc-review-'));
const project=path.join(dir,'repo'), home=path.join(dir,'private');
fs.mkdirSync(project);fs.mkdirSync(home);
const run=(...args)=>require('node:child_process').execFileSync(process.execPath,[path.resolve(__dirname,'../bin/check.js'),...args],{cwd:project,env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8',stdio:'pipe'});
const token=s=>s.match(/--confirm=[a-f0-9]{64}/)[0];
const put=(name,data)=>fs.writeFileSync(path.join(project,name),data);
try{
 for(const d of ['test','tests','src','.claude'])fs.mkdirSync(path.join(project,d));
 for(const name of ['mix.exs','pubspec.yaml','build.gradle.kts','CMakeLists.txt','deno.json','gradlew'])put(name,'{}');
 put('build.zig','b.step("test", "Run tests");');
 const issues=()=>JSON.parse(run('--json')).diagnostics.filter(d=>d.id==='stack-guide');
 assert.equal(issues().length,6);
 put('AGENTS.md','mix test\ndart test\n./gradlew test\nctest --test-dir build\ndeno test\nzig build test');
 assert.equal(issues().length,0);
 put('.mcp.json','{"mcpServers":{}}');
 run('--snapshot=first.json');
 const plan=run('--fix');
 assert(plan.includes('MCP server permissions'));
 put('.claude/settings.json','{"permissions":{"allow":["Bash(*)"]}}');
 assert.throws(()=>run('--fix',token(plan)),{status:2});
 run('--snapshot=second.json');
 const preview=run('--fix');
 assert(preview.includes('Claude permissions'));
 const restore=run('--fix',token(preview)).match(/--restore=[a-f0-9-]+/)[0];
 assert.equal(run('--fix').trim(),'No changes needed.');
 run(restore,token(run(restore)));
 assert(!fs.existsSync(path.join(project,'docs/REVIEW_CHECKLIST.md')));
 put('.claude/settings.json','{}');
 run('--snapshot=third.json');
 const trend=run('--trend=first.json,second.json,third.json');
 assert.match(trend,/\s1\s+0\s+0\n/);
 assert.match(trend,/\s0\s+1\s+0\s*$/);
 for(const files of ['first.json,first.json','../first.json,third.json','first.json,deno.json'])
  assert.throws(()=>run('--trend='+files),{status:2});
 console.log('Six stack hints, approval drift, rollback and timeline passed.');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
