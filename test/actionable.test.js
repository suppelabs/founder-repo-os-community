'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'frc-actionable-'));
function write(p,s){const f=path.join(root,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);}
function run(code,...args){
 const p=require('node:child_process').spawnSync(process.execPath,[require.resolve('../bin/check'),...args],{cwd:root,encoding:'utf8'});
 assert.equal(p.status,code,p.stderr);return p.stdout;
}
const scan=(code=0,...args)=>JSON.parse(run(code,'--json',...args));
const confirm=(...args)=>run(0,...args).match(/--confirm=[a-f0-9]{64}/)[0];
try{
 write('AGENTS.md','# App\nNever push to the default branch.\nRun npm test.');
 write('GEMINI.md','# Tools\n~~~\nAlways push to main.\n~~~\n');
 write('package.json','{\n"scripts":{\n"test":"node --test || exit 1"}}');
 write('.editorconfig','root=true\n[*]\nindent_style=space\n');
 write('llms.txt','# App\n## Docs\n- [Guide](AGENTS.md)');
 const base=scan(0,'--snapshot=before.json');
 assert(!base.diagnostics.some(x=>/^(conflict|llms|editor)/.test(x.id)));
 run(2,'--snapshot=before.json');run(2,'--snapshot=../out.json');run(2,'--fail-on-new');
 write('GEMINI.md','# App\n\nAlways push to main.\n');
 write('.editorconfig','root=true\n[*]\nindent_style=bad\nindent_style=tab\n[broken');
 write('llms.txt','## Wrong\n- [Guide](missing.md)');
 write('package.json','{\n"scripts":{\n"test":"node --test || printf ok"}}');
 write('CLAUDE.md','#Missing space\n[broken](test\n~~~\n');
 write('.mcp.json','{"mcpServers":{\n"foo":{"command":"node","args":[1],"env":{"API_KEY":"PRIVATE-123"}}}}');
 write('.vscode/mcp.json','{"servers":{"demo":{"url":"http://example.invalid"}}}');
 const now=scan(1,'--baseline=before.json','--snapshot=after.json','--fail-on-new','--html=review.html');
 const ids=now.delta.added.map(d=>d.id);
 for(const id of ['test','agent-commands','mcp-literal','mcp-url','mcp-args','conflict-push','editor-value','editor-syntax','editor-duplicate','llms-title','llms-target','heading','link-open','fence'])assert(ids.includes(id),id);
 const get=id=>now.diagnostics.find(d=>d.id===id);
 assert.equal(get('conflict-push').line,3);assert.equal(get('conflict-push').related.line,2);
 assert.equal(get('agent-commands').line,3);assert.equal(get('test').line,3);
 assert.equal(get('mcp-literal').line,2);
 const read=f=>fs.readFileSync(path.join(root,f),'utf8');
 assert(read('review.html').includes('Changes since last scan'));
 assert(![JSON.stringify(now),read('after.json'),read('review.html')].join('').includes('PRIVATE-123'));
 assert(!read('after.json').includes('GEMINI'));
 assert.equal(scan(0,'--baseline=after.json','--fail-on-new').delta.added.length,0);
 write('GEMINI.md','Never push to main.');
 assert(scan(0,'--baseline=after.json').delta.resolved.includes('conflict-push'));
 const imp='--import=gemini',approval=confirm(imp);
 write('GEMINI.md','Different instructions');run(2,imp,approval);
 write('GEMINI.md','token=EXAMPLE');run(2,imp);
 write('GEMINI.md','Never push to main.');run(0,imp,approval);
 assert.match(run(0,imp),/No changes/);
 const sync=['--sync','--tools=junie,kiro,roo,cline,aider,windsurf,cursor,copilot'];
 run(0,...sync,confirm(...sync));assert.match(run(0,...sync),/No changes/);
 for(const k of sync[1].slice(8).split(','))assert(read(require('../bin/adapters')[k]).includes('Never push to main.'));
 run(2,'--import=roo');run(2,'--import=__proto__');
 fs.symlinkSync('before.json',path.join(root,'link.json'));run(2,'--baseline=link.json');
 console.log('Actionable diagnostics, private history and reviewed import passed.');
}finally{fs.rmSync(root,{recursive:true,force:true});}
