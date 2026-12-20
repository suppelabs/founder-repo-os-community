'use strict';
const assert=require('node:assert/strict');
const inspect=require('../bin/agent-config');
function check(path,body,expected){
 const rows=[];
 inspect({exists:p=>p===path,read:()=>body,listDir:p=>path.startsWith(p+'/')?[path.slice(p.length+1).split('/')[0]]:[]},
 (...row)=>rows.push(row));
 assert.deepEqual(rows.map(r=>r[0]),expected);
 for(const row of rows)assert.equal(row[1],path);
 assert(!JSON.stringify(rows).includes('DO_NOT_REPEAT'));
}
const codex='.codex/config.toml';
check(codex,'web_search = "indexed"\nmodel_reasoning_effort = "custom"\ncli_auth_credentials_store = "ephemeral"',[]);
check(codex,'# comment\nweb_search = "DO_NOT_REPEAT"\n[agents]\nmax_threads=0',['codex-web_search','codex-agents.max_threads']);
check(codex,'[profiles.sample]\nweb_search="unknown"',[]);
check('opencode.json','{"mcp":{"servers":{"local":{"command":["node"],"type":"local"}}},"update":"notify"}',[]);
check('opencode.json','{"mcp":{"servers":{"sample":{"type":"local","command":[]}}},"subagent_depth":-1}',['opencode-subagent_depth','opencode-command']);
check('.claude/settings.json','{"hooks":{"PreToolUse":[{"hooks":[{"type":"command","timeout":0}]}]}}',['hook-command','hook-timeout']);
check('skills/demo/SKILL.md','---\nname: bad--name\n---',['meta-description','meta-name']);
check('.claude/agents/demo.md','---\nname: demo\ndescription: Help\nmemory: project\n---',[]);
check('.claude/skills/demo/SKILL.md','---\ndescription: Help\nagent: review\n---',['meta-agent']);
console.log('Agent configuration checks passed');
check('.gemini/settings.json','{"mcpServers":{"bad":{"trust":true}}}',['agent-transport','agent-trust']);
check('.kiro/agents/test.json','{"name":"demo","tools":["read"]}',[]);
check('.kiro/agents/test.json','{"allowedTools":["*"]}',['kiro-name','kiro-auto']);
check('.windsurf/skills/check/SKILL.md','Missing header',['meta-header']);
check('.claude/skills/demo/SKILL.md','---\nshell: zsh\ndescription: Help\n---',['meta-shell']);
check('opencode.json','{"permission":{"read":"nope"}}',['opencode-policy']);
const {diagnostics}=require('../bin/live');
for(const manager of ['npm','bun','yarn','pnpm']){
 const uri='file:///test/AGENTS.md';
 const docs=new Map([['file:///test/package.json','{"scripts":{"test":"node --test"}}'],
   [uri,manager+' run test\n'+manager+' run smoke\n'+manager+' run --if-present absent']]);
 assert.deepEqual(diagnostics(docs).get(uri).map(r=>r.range.start.line),[1]);
}
const cli=require('node:path').resolve(__dirname,'../bin/check.js');
const demo=require('node:child_process').execFileSync(process.execPath,[cli,'--demo'],{encoding:'utf8'});
assert.match(demo,/1 missing script → 0/);
const inspectProject=require('../bin/inspect');
function issues(file,body){
 const rows=inspectProject({read:f=>f===file?body:'',exists:f=>f===file,matchesTarget:()=>false,listDir:()=>[],rules:[]});
 assert(!JSON.stringify(rows).includes('PRIVATE_MARKER'));
 return rows.map(x=>x.id);
}
const plugin='.claude-plugin/plugin.json';
assert.deepEqual(issues(plugin,'{"name":"demo","version":"1.0.0-beta.1","author":{"name":"Team"}}'),[]);
assert.deepEqual(issues(plugin,'{"version":"1.0","author":{},"homepage":"PRIVATE_MARKER"}'),['plugin-name','plugin-version','plugin-author','plugin-homepage']);
assert.deepEqual(issues(plugin,'{"name":"demo","agents":"../outside"}'),['plugin-path']);
assert.deepEqual(issues(plugin,'[]'),['plugin-object']);
assert.deepEqual(issues('.claude-plugin/marketplace.json',JSON.stringify({name:'demo',owner:{name:'Team'},plugins:[{name:'a',source:'./a'},{name:'a',source:'./b'}]})),['marketplace-duplicate']);
const kiro='.kiro/settings/mcp.json';
assert.deepEqual(issues(kiro,'{"mcpServers":{"one":{"command":"node"},"two":{"command":"node"}}}'),[]);
assert.deepEqual(issues(kiro,'{"mcpServers":{"one":{"command":"node"},"o\\u006ee":{"command":"node"}}}'),['mcp-duplicate']);
assert.deepEqual(issues(kiro,'{"mcpServers":{"test":{"command":"node","timeout":0}}}'),['mcp-timeout']);
check('.claude/settings.json','{"teammateMode":"auto","disableBundledSkills":false}',[]);
check('.claude/settings.json','{"teammateMode":"PRIVATE_MARKER","worktree":{"baseRef":"invalid"}}',['claude-teammateMode','claude-base-ref']);
console.log('Plugin, marketplace, settings and MCP regression checks passed');
assert.deepEqual(issues(plugin,'{"name":"demo","skills":"."}'),[]);
assert.deepEqual(issues(kiro,'{"mcpServers":{"one":{"command":"node","env":{"API_TOKEN":"$PRIVATE_MARKER"}}}}'),['mcp-variable']);
check('.claude/settings.json','{"autoMemoryEnabled":false,"preferredNotifChannel":"auto"}',[]);
check('.claude/settings.json','{"autoMemoryEnabled":0,"preferredNotifChannel":"PRIVATE_MARKER"}',['claude-autoMemoryEnabled','claude-preferredNotifChannel']);

function review(file,body,expected){
 const rows=[];
 const io={read:p=>{assert.equal(p,file);return body;},exists:p=>p===file,
  listDir:d=>file.startsWith(d+'/')?[file.slice(d.length+1).split('/')[0]]:[]};
 for(const fn of [require('../bin/rule-docs'),require('../bin/client-review')])fn(io,(...row)=>rows.push(row));
 assert.deepEqual(rows.map(x=>x[0]),expected);
 assert(!JSON.stringify(rows).includes('DO_NOT_REPEAT'));
}
const steering='.kiro/steering/rules.md';
review(steering,'---\ninclusion: fileMatch\nfileMatchPattern: "**/*.{ts,js}"\n---\nRun tests.',[]);
review(steering,'---\ninclusion: fileMatch\n---\nReview changes.',['doc-steering-missing']);
review('.cursor/rules/main.mdc','---\nalwaysApply: true\nglobs: "*.ts"\n---\nTest.',['doc-cursor-redundant']);
review('.claude/agents/test.md','---\ntools: Read, Edit\ndisallowedTools: Edit\n---\nTest.',['doc-agent-overlap']);
review('.kiro/agents/test.json',JSON.stringify({tools:['@git'],allowedTools:['@git/read'],resources:['file://README.md']}),[]);
review('.kiro/agents/test.json',JSON.stringify({prompt:'token=DO_NOT_REPEAT_12345',tools:['read','read']}),['client-agent-duplicate','client-agent-literal']);
review('.kiro/hooks/test.kiro.hook',JSON.stringify({when:{type:'fileEdited'},then:{type:'runCommand'}}),['client-hook-patterns','client-hook-payload']);
review('opencode.json',JSON.stringify({permission:{bash:{'*':'ask','git status':'allow'}}}),[]);
review('opencode.json',JSON.stringify({permission:{bash:{'git status':'allow','*':'ask'}}}),['client-oc-shadow']);
review('.mcp.json',JSON.stringify({tools:[{name:'read',description:'Read a file',inputSchema:{type:'object'}}]}),[]);
review('.mcp.json',JSON.stringify({mcpServers:{x:{command:'npx',args:['-y','@team/tool@1.2.3']}}}),[]);
review('.mcp.json',JSON.stringify({tools:[null],mcpServers:{x:{command:'npx',args:['-y','@team/tool']}}}),['client-mcp-pin']);
review('.gemini/settings.json','{"tools":{"allowed":["run_shell_command"]}}',['client-gemini-shell']);
review('.claude/settings.json','{"hooks":{"PreToolUse":[{"hooks":[{"type":"command","command":"echo ok"}]}]}}',['client-claude-all-tools']);
review('.claude/settings.json','{"idleCompaction":false}',[]);
review('.claude/settings.json','{"idleCompaction":"false"}',['client-claude-idle']);
review('.codex/config.toml','[mcp_servers.docs]\nenabled = true',['profile-transport']);
review('.codex/config.toml','[mcp_servers.docs]\ncommand = "node"',[]);
review('.amp/settings.json','{"amp.mcpPermissions":[{"matches":"*"}]}',['client-amp-permissions']);
review('.github/copilot-instructions.md','Review the API tests.',[]);
review('.github/copilot-instructions.md','See @~/common/team.md',['instructions-home-import']);
review('.codex/skills/format/SKILL.md','---\nname: format\ndescription: Format source files\nhooks: custom\n---\nRun the formatter.',['doc-skill-portability']);
review('AGENTS.md','# Overview\n## Test\n\nRun unit tests.',[]);
review('AGENTS.md','# Overview\n### Test',['instructions-heading']);
review('CLAUDE.md','<guidance>\n<checks>\n</checks>\n</guidance>',[]);
review('CLAUDE.md','<guidance>\n<checks>\n</guidance>\n</checks>',['instructions-order']);
review('CLAUDE.md','~~~\n<rule>\n@missing.md\n~~~',[]);
review('CLAUDE.md','@docs/style.md\n@docs/style.md',['instructions-missing','instructions-duplicate']);
review('.claude/skills/tasks/SKILL.md','---\nname: tasks\ndescription: List the current tasks\n---\nhooks:\n  Example:',[]);
review('.claude-plugin/plugin.json','{"name":"claude-format","description":"Format files."}',[]);
const snippet=expr=>'---\nname: processes\ndescription: Show CPU usage.\n---\n~~~bash\n'+expr+'\n~~~';
review('.claude/skills/processes/SKILL.md',snippet('\\$2'),[]);
review('.claude/skills/processes/SKILL.md',snippet('$2'),['doc-skill-argument']);
review('.claude/skills/processes/SKILL.md',snippet('\\\\$2'),['doc-skill-argument']);
const parseOC=require('../bin/compatibility').parse;
assert.deepEqual(parseOC('{/* note */ "url":"https://example.org/a,}", "list":[true,], // note\n}'),{url:'https://example.org/a,}',list:[true]});
for(const invalid of ['{"a":}', '[,]', '{,}', '{"x":,}', '{/*', '[1,,]'])assert.throws(()=>parseOC(invalid));
review('.kiro/agents/test.json','{"name":"demo","tools":["@builtin"],"allowedTools":["read"]}',[]);
review('.kiro/agents/test.json','{"name":"demo","tools":["read"],"allowedTools":["@example/get"]}',['client-agent-grant']);
review('.kiro/settings/mcp.json','{"mcpServers":{"x":{"oauth":{"clientSecret":"DO_NOT_REPEAT"}}}}',['client-kiro-server-oauth']);
review('.mcp.json','{"mcpServers":{"workspace":{"command":"node"}}}',['client-mcp-workspace']);
review('opencode.json','{"permission":{"raed":"allow"}}',['client-oc-typo']);
review('.codex/config.toml','[skills]\nmax_context_tokens=10000',[]);
review('.codex/config.toml','[skills]\nmax_context_tokens=10001',['profile-budget']);
review('.codex/config.toml','[features]\nmemories=true',[]);
review('.codex/config.toml','[features]\nnot_a_real_feature_name=true',['profile-feature']);
review('.kiroignore','tmp/\n!tmp/notes.md',['ignore-parent']);
review('.kiroignore','tmp/*\n!tmp/notes.md',[]);
review('CLAUDE.md','Avoid global state.\nNever log user.email.\nDo not export account data.',['instructions-negative']);
review('CLAUDE.md','Avoid global state. Pass state explicitly.\nNever log user.email.',[]);
reviewTS();
function reviewTS(){
 const scan=require('../bin/ts-review');
 function flags(doc){
  const out=[];scan('tsconfig.json',doc,(id,file,line,cause,fix)=>{assert(!JSON.stringify([cause,fix]).includes('DO_NOT_REPEAT'));out.push(id);});return out;
 }
 assert.deepEqual(flags('{/*ok*/"compilerOptions":{"strict":true,"jsx":"react-jsx",},}'),[]);
 assert.deepEqual(flags('{"compilerOptions":{"strict":"DO_NOT_REPEAT","paths":{"bad":false}}}'),['ts-option-strict','ts-option-paths']);
 assert.deepEqual(flags('{"compilerOptions":{"sourceMap":true,"inlineSourceMap":true}}'),['ts-maps']);
 assert.deepEqual(flags('{"extends":"../base","compilerOptions":{"noEmit":null}}'),[]);
 assert.deepEqual(flags('{"references":[{}]}'),['ts-references']);
 assert.deepEqual(flags('{"compilerOptions":{"plugins":[{"name":"example"}]}}'),[]);
 assert.deepEqual(flags('{"compilerOptions":{"plugins":[null]}}'),['ts-option-plugins']);
 assert.deepEqual(flags('{"compilerOptions":{"__proto__":"skip"}}'),[]);
}
function scoped(file,source){
 const out=[],io={read:p=>{assert.equal(p,file);return source;},exists:p=>p===file,
 listDir:d=>file.startsWith(d+'/')?[file.slice(d.length+1).split('/')[0]]:[]};
 for(const fn of [require('../bin/scoped-review'),require('../bin/hook-review')])fn(io,(...r)=>out.push(r));
 assert(!JSON.stringify(out).includes('DO_NOT_REPEAT'));
 return out.map(r=>r[0]);
}
assert.deepEqual(scoped('.cursor/hooks.json','{"version":1,"hooks":{"workspaceOpen":[]}}'),[]);
assert.deepEqual(scoped('.cursor/hooks.json','{"version":1,"hooks":{"sessionStart":[{"type":"command"}]}}'),['hooks-cursor-command']);
assert.deepEqual(scoped('.github/instructions/frontend.instructions.md','---\napplyTo: "**/*.tsx"\n---\nRun tests.'),[]);
assert.deepEqual(scoped('.github/agents/format.agent.md','---\ndescription: Check styles\ntarget: DO_NOT_REPEAT\n---\nCheck it.'),['scope-copilot-target']);
assert.deepEqual(scoped('.kiro/hooks/check.json','{"version":"v1","hooks":[{"trigger":"PreToolUse","matcher":"^write$","action":{"type":"command","command":"echo ok"}}]}'),[]);
assert.deepEqual(scoped('.codex/hooks.json','{"hooks":{"PreToolUse":[{"hooks":[{"type":"command","command":"echo ok","timeout":"30"}]}]}}'),['hooks-codex-timeout']);

// Additional client formats. Include escaped duplicate keys, credential redaction
// and valid controls with repeated strings and nested values.
{
 const fmt=require('../bin/client-formats');
 const tips=require('../bin/publication');
 const kiro='.kiro/settings/cli.json', hook='.github/hooks/pre.json';
 function fixture(file,data){
  return {exists:p=>p===file||file.startsWith(p+'/'),read:()=>typeof data==='string'?data:JSON.stringify(data),listDir:()=>['pre.json']};
 }
 function verify(file,data,ids){
  const found=[];
  fmt(fixture(file,data),(...args)=>found.push(args));
  assert.deepEqual(found.map(r=>r[0]),ids);
  assert(!JSON.stringify(found).includes('DO_NOT_REPEAT'));
 }
 verify(kiro,'{"a":"a","\\u0061":false}',['kiro-cli-duplicate']);
 verify(kiro,{x:'x',y:{x:'x'},z:['x','x'],'toolSearch.minPct':0,'compaction.autoCompactionThreshold':100},[]);
 verify(kiro,{'toolSearch.minTokens':-1,'chat.enableKnowledge':'no','toolSearch.minPct':-1},['kiro-cli-tokens','kiro-cli-boolean','kiro-cli-percent']);
 verify(kiro,'{',['kiro-cli-json']);
 verify(hook,{hooks:{sessionStart:[{type:'http',headers:{Authorization:'Bearer DO_NOT_REPEAT'}}]}},['copilot-hook-literal']);
 verify(hook,{hooks:{postToolUse:[{powershell:'script',bash:'script'},{type:'http',url:'https://example.org',headers:{Authorization:'Bearer ${TOKEN}'}}]}},[]);
 verify('.cursor/environment.json',{install:'export PASSWORD=DO_NOT_REPEAT && npm run dev'},['cursor-env-literal','cursor-env-daemon']);
 verify('gemini-extension.json',{name:'abc',version:'1.0.0',settings:[{envVar:'KEY_TOKEN',sensitive:true}]},[]);
 verify('gemini-extension.json',{name:'abc',version:'1',settings:[{envVar:'MY_PASSWORD'}]},['gemini-extension-sensitive']);
 const plugin='.claude-plugin/plugin.json';
 assert.deepEqual(tips(fixture(plugin,{name:'alpha',version:'1.2.3',description:'ok'})),[]);
 const notes=tips(fixture(plugin,{name:'claude-DO_NOT_REPEAT'}));
 assert.deepEqual(notes.map(n=>n.id),['plugin-publish-name','plugin-publish-details']);
 assert(!JSON.stringify(notes).includes('DO_NOT_REPEAT'));
 assert.equal(tips(fixture('.claude-plugin/marketplace.json',{name:'claude-plugins-official'}))[0].id,'market-origin');
 console.log('Additional client and distribution controls passed');
}

{
 const scan=require('../bin/project-formats');
 function ids(file,data){
  const found=[];
  scan({read:()=>typeof data==='string'?data:JSON.stringify(data),
   exists:p=>file===p||file.startsWith(p+'/'),
   listDir:p=>[file.slice(p.length+1).split('/')[0]]},
   (...row)=>found.push(row));
  assert(!JSON.stringify(found).includes('DO_NOT_REPEAT'));
  return found.map(r=>r[0]);
 }
 const file='.codex-plugin/plugin.json';
 const ok={name:'notes.a',version:'1.0.0',description:'DO_NOT_REPEAT',skills:'./skills',interface:{defaultPrompt:['a'.repeat(500)]}};
 assert.deepEqual(ids(file,ok),[]);
 assert.deepEqual(ids(file,{...ok,skills:'./../hidden'}),['codex-plugin-parent']);
 assert.deepEqual(ids(file,{...ok,interface:{defaultPrompt:['a'.repeat(501)]}}),['codex-plugin-length']);
 assert.deepEqual(ids('plugin.json',{homepage:12}),[]);
 const wf='.kiro/workflows/docs.workflow.json';
 const a={id:'a',type:'step',prompt:'Write'},b={id:'b',type:'step',prompt:'Edit {{a.output}}'};
 assert.deepEqual(ids(wf,{steps:[a,b]}),[]);
 assert.deepEqual(ids(wf,{steps:[b,a]}),['kiro-workflow-order']);
 assert.deepEqual(ids(wf,{steps:[a,a]}),['kiro-workflow-duplicate']);
 assert.deepEqual(ids('.cursor/cli.json',{permissions:{allow:['WebFetch(example.com)']}}),[]);
 assert.deepEqual(ids('.cursor/cli.json',{permissions:{allow:['WebFetch(*)']}}),['cursor-cli-broad']);
 assert.deepEqual(ids('.gemini/policies/base.toml','[[rule]]\ncommandRegex="ok"\n[[rule]]\ncommandPrefix="other"'),[]);
 assert.deepEqual(ids('.codex/rules/demo.rules','prefix_rule(pattern=["sh"], decision="prompt")'),[]);
 console.log('Manifest, workflow and client policy controls passed');
}

{
 const policy=require('../bin/kiro-policy');
 function ids(raw){
  const events=[];
  policy(raw,(...args)=>events.push(args));
  assert(!JSON.stringify(events).includes('DO_NOT_REPEAT'));
  return events.map(r=>r[0]);
 }
 assert.deepEqual(ids('rules: []'),[]);
 assert.deepEqual(ids('rules: [{capability: shell, effect: allow}]'),['broad']);
 assert.deepEqual(ids('rules: [{capability: shell, match: ["x,y", "DO_NOT_REPEAT"], effect: allow}]'),[]);
 assert.deepEqual(ids('rules:\n  - capability: shell\n    match:\n      - "git *"\n    effect: allow'),[]);
 assert.deepEqual(ids('rules:\n  - capability: fs_write\n    match: ["src/**"]\n    effect: deny'),[]);
 assert.deepEqual(ids('rules: [{capability: mcp, match: ["@demo"], effect: allow}]'),['server']);
 assert.deepEqual(ids('rules: [{capability: shell, match: ["abc"]'),['limited']);
 const wildcard='  - {capability: sandbox_network, match: ["*.example.org"], effect: allow}';
 const deny='  - {capability: sandbox_network, match: ["sub.example.org"], effect: deny}';
 assert.deepEqual(ids(['rules:',deny,wildcard].join('\n')),[]);
 assert.deepEqual(ids(['rules:',wildcard,deny].join('\n')),['order']);
 assert.deepEqual(ids(['rules:',wildcard,deny.replace('sub.example','subexample')].join('\n')),[]);
 check('skills/publish/SKILL.md','---\nname: build\ndescription: Check source\n---',['meta-folder']);
 check('skills/build/SKILL.md','---\nname: build\ndescription: Check source\n---',[]);
 console.log('Policy ordering, scope, skill identity and redaction controls passed');
}

{
 const review=require('../bin/tree-review');
 function inspectTree(files){
  const found=[],names=Object.keys(files);
  function has(p){return p.endsWith('/')?names.some(n=>n.startsWith(p)):names.includes(p);}
  const exists=p=>has(p)||has(p+'/');
  const listDir=p=>[...new Set(names.filter(n=>n.startsWith(p+'/')).map(n=>n.slice(p.length+1).split('/')[0]))];
  review({exists,listDir,matchesTarget:has,read:p=>{
   assert(!p.startsWith('/')&&!p.split('/').includes('..'));
   return files[p]||'';
  }},(...entry)=>found.push(entry));
  assert(!JSON.stringify(found).includes('DO_NOT_REPEAT'));
  return found.map(r=>r[0]);
 }
 assert.deepEqual(inspectTree({'CLAUDE.md':'@docs/start.md','docs/start.md':'@../CLAUDE.md'}),['tree-cycle']);
 assert.deepEqual(inspectTree({'CLAUDE.md':'@../outside.md\n~~~\n@CLAUDE.md\n[doc](gone.md)\n~~~\n<!-- @CLAUDE.md -->'}),[]);
 assert.deepEqual(inspectTree({'CLAUDE.md':'[doc](gone.md)'}),['tree-link']);
 assert.deepEqual(inspectTree({'AGENTS.md':'npm test','CLAUDE.md':'pnpm test'}),['tree-manager']);
 assert.deepEqual(inspectTree({'AGENTS.md':'npm test','CLAUDE.md':'npm run test'}),[]);
 assert.deepEqual(inspectTree({'AGENTS.md':'ü'.repeat(16384)}),[]);
 assert.deepEqual(inspectTree({'AGENTS.md':'ü'.repeat(16385)}),['tree-size']);
 assert.deepEqual(inspectTree({'app/AGENTS.md':'old','app/AGENTS.override.md':'new'}),['tree-shadow']);
 const a='skills/name/SKILL.md',b='.agents/skills/name/SKILL.md';
 assert.deepEqual(inspectTree({[a]:'Same',[b]:'Same'}),[]);
 assert.deepEqual(inspectTree({[a]:'DO_NOT_REPEAT',[b]:'Other'}),['tree-copies']);
 assert.deepEqual(inspectTree({[a]:'Run scripts/test.sh','skills/name/scripts/test.sh':'read -p "DO_NOT_REPEAT" answer'}),['tree-prompt']);
 console.log('Tree review, import containment, size boundaries and mirrored skills passed');
}

{
 const profiles=require('../bin/client-profiles');
 function verify(file,data,expected){
  const found=[];
  profiles({exists:p=>file===p||file.startsWith(p+'/'),
   read:p=>{assert.equal(p,file);return typeof data==='string'?data:JSON.stringify(data);},
   listDir:p=>[file.slice(p.length+1).split('/')[0]]},
   (...args)=>found.push(args));
  assert.deepEqual(found.map(r=>r[0]),expected);
  assert(!JSON.stringify(found).includes('DO_NOT_REPEAT'));
 }
 verify('.pi/settings.json',{defaultThinkingLevel:'medium'},[]);
 verify('.pi/mcp.json',{mcpServers:{'x-y':{command:'example'},x_y:{url:'https://example.org'}}},['pi-server-collision']);
 verify('.pi/agent/themes/base.json',{vars:{sky:'#bedafe'},colors:{text:'sky'}},[]);
 verify('package.json',{name:'plain',skills:42},[]);
 verify('.agents/rules/demo.md','---\ntrigger: glob\nglobs: "*.ts"\n---\nBody',[]);
 verify('.agents/hooks.json',{hooks:{PreToolUse:[]}},[]);
 verify('.agents/hooks.json',{hooks:{DO_NOT_REPEAT:[]}},['agy-hook-event']);
 verify('.grok/config.toml','# model = 4\n[mcp_servers.docs]\ncommand = "example"',[]);
 verify('.grok/config.toml','[mcp_servers.docs]\ncommand = 42',['grok-command']);
 verify('.grok/skills/demo/SKILL.md','---\nname: demo\ndisable-model-invocation: true\n---\nallowed-tools: Bash',[]);
 verify('.grok-plugin/plugin.json',{name:'demo',skills:'../DO_NOT_REPEAT'},['grok-plugin-parent']);
 console.log('Additional Pi, Grok and Antigravity controls passed');
}

{
 const inspect=require('../bin/client-profiles');
 function probe(file,content){
  const events=[];
  inspect({exists:p=>p===file||file.startsWith(p+'/'),read:()=>content,
   listDir:p=>[file.slice(p.length+1)]},id=>events.push(id));
  return events;
 }
 const list=n=>'custom-rules:\n  - id: docs\n    file-patterns: ['+Array(n).fill('"a,b"').join(', ')+']';
 assert.deepEqual(probe('REVIEW_RULES.yaml',list(20)),[]);
 assert.deepEqual(probe('REVIEW_RULES.yaml',list(21)),['kiro-review-patterns']);
 assert.deepEqual(probe('REVIEW_RULES.yaml','default-rule:\n  confidence-threshold: 1'),[]);
 const flow='/**\n * ---\n * phase: Read -- one\n * phase: Read -- two\n * ---\n */';
 assert.deepEqual(probe('.grok/workflows/docs.js',flow),['grok-workflow-phase']);
 assert.deepEqual(probe('.grok/workflows/docs.js',flow.replace('Read -- two','Write -- two')),[]);
 console.log('Review boundary and workflow controls passed');
}

check('opencode.json','{"tui":{"scroll_speed":0,"diff_style":"flat"}}',['opencode-speed','opencode-diff']);
check('opencode.json','{"tui":{"scroll_speed":0.001,"diff_style":"stacked"}}',[]);
check('.codex/skills/sample/SKILL.md','---\nname: sample\ndescription: Check <files>\n---\nReview files.',['meta-angles']);
for(const [path,bad,good,id] of [
 ['.windsurf/hooks.json',{hooks:{pre_read_file:[]}},{hooks:{pre_read_code:[]}},'cascade-event'],
 ['.devin/hooks.json',{hooks:{pre_write_code:[{}]}},{hooks:{pre_write_code:[{command:'example'}]}},'cascade-command'],
 ['etc/claude-code/managed-settings.json',{channelsEnabled:'false'},{channelsEnabled:false},'managed-channelsEnabled'],
 ['etc/claude-code/managed-settings.json',{sandbox:{socatPath:''}},{sandbox:{socatPath:'example'}},'managed-path']
]){
 for(const [c,ids] of [[bad,[id]],[good,[]]]){
  const found=[];
  require('../bin/client-formats')({exists:p=>p===path,read:()=>JSON.stringify(c)},id=>found.push(id));
  assert.deepEqual(found,ids);
 }
}
require('./integration-review.test');
