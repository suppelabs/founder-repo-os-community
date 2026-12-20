'use strict';
// Local advisory checks. Never resolve a reference outside the selected tree.
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const arr=x=>Array.isArray(x)?x:[];
const vals=x=>obj(x)?Object.values(x):[];
const str=x=>typeof x==='string'?x:'';
const lines=s=>s.trimEnd().split('\n').length;
const header=s=>s.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]||'';
const safe=p=>typeof p==='string'&&p.length<512&&/^[\w.-]+(?:\/[\w.-]+)*$/.test(p)&&!p.split('/').some(x=>x==='.'||x==='..');
const parsed=s=>{try{return require('./compatibility').parse(s);}catch{return null;}};
const possibleSecret=s=>/(?:gh[pousr]_[\w]{24,}|sk-[\w-]{25,}|AKIA[A-Z0-9]{16}|(?:api[_-]?key|token|password)\s*[:=]\s*["']?[\w-]{16,})/i.test(s);
module.exports=({read,exists,listDir,fileSize,entries},add)=>{
 if(!listDir)return;
 let files=320,dirs=160;
 const seen=new Set(),cache=new Map();
 function warn(id,p,msg,fix){
  if(seen.has(id+'@'+p))return;
  seen.add(id+'@'+p);add('integration-'+id,p,null,msg,fix);
 }
 function limit(){warn('limit','.','Integration review reached its scan limit.','Review remaining configuration files separately.');}
 function list(dir){
  if(cache.has(dir))return cache.get(dir);
  if(dirs--<=0){limit();return [];}
  if(dir!=='.'&&!exists(dir)){cache.set(dir,[]);return [];}
  const names=listDir(dir).filter(n=>n!=='.'&&n!=='..'&&!/[\\/\0]/.test(n)).sort();
  if(names.length>160)limit();
  const result=names.slice(0,160).map(n=>dir==='.'?n:dir+'/'+n);
  cache.set(dir,result);return result;
 }
 function file(p,fn){
  if(!exists(p))return;
  if(files--<=0){limit();return;}
  fn(read(p)||'',p);
 }
 function each(dir,re,fn){for(const p of list(dir))if(re.test(p))file(p,fn);}
 for(const tool of ['amazonq','continue']){
  each('.'+tool+'/rules',/\.md$/i,(s,p)=>{
   const body=s.slice(header(s)?s.indexOf('\n---',4)+4:0);
   if(!body.replace(/<!--[\s\S]*?-->/g,'').trim())
    warn(tool+'-empty',p,'Rule file has no instructions.','Add a concrete project rule or remove the unused file.');
   if(/^(?:<{7} |>{7} )/m.test(body)&&/^={7}\s*$/m.test(body))
    warn(tool+'-merge',p,'Unresolved merge markers in project rules.','Resolve both versions before syncing.');
   if(possibleSecret(s))warn(tool+'-secret',p,'Possible embedded credential in project rules.','Review locally and rotate any exposed credential.');
  });
 }
 function config(p,fn){file(p,(s)=>{const c=parsed(s);if(obj(c))fn(c,p);});}
 function moved(p,id,fix){if(exists(p))warn(id,p,'Legacy or unsupported configuration location.',fix);}
 function imports(s,p){
  for(const [,path] of s.replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g,'').matchAll(/(?:^|[ \t])@([\w./-]+\.md)(?=[.,:;\s]|$)/gm))if(safe(path)&&!exists(path)){warn('import',p,'Missing imported document.','Correct the local @ reference.');break;}
 }
 function instructions(s,p){
  if(s.length>12000)warn('windsurf-budget',p,'AGENTS.md exceeds 12,000 characters.','Check Windsurf limits and split by directory.');
  if(s.length>50000)warn('kiro-budget',p,'Kiro may truncate these instructions.','Keep key instructions within 50,000 characters.');
  if(/^inclusion:/m.test(header(s)))warn('kiro-header',p,'Kiro ignores steering metadata in AGENTS.md.','Move conditional rules to steering.');
  if(s.trim()&&!/^#/m.test(s)&&!/[\x60/]|(?:npm|cargo|pytest|make|go) \w/.test(s))warn('context',p,'No headings, paths or setup commands found.','Add project-specific build or test guidance.');
  if(possibleSecret(s))warn('credential',p,'Possible embedded credential in instructions.','Remove it and review exposure.');
  for(const [,f] of s.matchAll(/\x60([\w./-]+\.md)\x60/g)){
   if(safe(f)&&!exists(f)){warn('doc-ref',p,'Referenced Markdown path not found.','Check relative paths against the repository.');break;}
  }
 }
 file('AGENTS.md',instructions);
 for(const dir of ['packages','apps','services'])for(const sub of list(dir)){
  if(!exists('AGENTS.md')&&exists(sub+'/AGENTS.md'))warn('nested',sub+'/AGENTS.md','Nested instructions without a root guide.','Consider a root guide for shared commands.');
 }
 file('.agnix.toml',(s,p)=>{if(!/^\s*\[tool_versions\]/m.test(s))warn('pin',p,'No tool version table found.','Pin the client versions used for compatibility tests.');});
 each('.',/\.md$/,imports);
 file('CLAUDE.md',(s,p)=>{
  if(lines(s)>200)warn('claude-lines',p,'Long Claude instructions.','Aim for fewer than 200 lines.');
  if((s.match(/^[│\s]*[├└]─/gm)||[]).length>=15)warn('tree',p,'Long directory tree in instructions.','Reference the project layout instead.');
  let count=lines(s);
  for(const f of new Set(Array.from(s.matchAll(/^@([\w./-]+\.md)$/gm),m=>m[1]).slice(0,20)))if(safe(f)&&f!==p)file(f,t=>count+=lines(t));
  each('.claude/rules',/\.md$/,t=>{if(!/^paths:/m.test(header(t)))count+=lines(t);});
  if(count>400)warn('startup',p,'More than 400 lines of startup guidance.','Move optional guidance to scoped documents.');
 });
 for(const dir of list('.claude/agent-memory'))file(dir+'/MEMORY.md',(s,p)=>{if(lines(s)>200)warn('memory',p,'Long agent memory index.','Move details after line 200 into linked files.');});
 let descriptionSize=0;
 each('.claude/agents',/\.md$/,(s,p)=>{
  const h=header(s);
  descriptionSize+=(h.match(/^description:.*$/m)?.[0]||'').length;
  for(const [,name] of h.matchAll(/^skills:\s*\n\s*-\s+([\w-]+)/gm)){
   const f='.claude/skills/'+name+'/SKILL.md';
   if(safe(f)&&/^disable-model-invocation:\s*true/m.test(header(read(f))))warn('preload',p,'Preloaded skill disables model invocation.','Review the referenced skill and agent preload list.');
  }
 });
 if(descriptionSize>32000)warn('agent-budget','.claude/agents','Large combined agent descriptions.','Keep only selection criteria in descriptions.');
 moved('.claudeignore','claude-ignore','Use supported Claude permission rules and verify actual access.');
 config('.claude/settings.json',(c,p)=>{
  if(c.autoMode!==undefined||c.allowedProviders!==undefined)warn('managed',p,'Managed settings in project configuration.','Verify the effective policy at the managed scope.');
  if(['explanatory','learning'].includes(c.outputStyle))warn('style',p,'Built-in style name has different capitalization.','Check Explanatory or Learning.');
  if(exists('secrets')&&Array.isArray(c.permissions?.allow)&&!c.permissions.deny)warn('deny',p,'Secrets folder and no project deny list.','Verify effective read restrictions before granting access.');
  for(const [event,blocks] of Object.entries(obj(c.hooks)?c.hooks:{}))for(const block of arr(blocks))for(const h of arr(block?.hooks)){
   if(event==='SessionEnd'&&Number(h?.timeout)>2)warn('session',p,'SessionEnd hook may outlast the default shutdown window.','Check the configured session cleanup budget.');
   if(event==='Stop'&&h?.if!==undefined)warn('hook-if',p,'Stop hook has an unsupported if condition.','Review the event filter.');
  }
 });
 config('.claude/managed-settings.json',(c,p)=>{if(c.forceLoginOrgUUID&&c.allowedAdminConsoleOrgUUIDs)warn('login',p,'Overlapping organization login controls.','Check which login setting takes precedence.');});
 each('.claude/commands',/\.md$/,(s,p)=>{if(/^name:/m.test(header(s)))warn('legacy-command',p,'Legacy command declares a name.','Use the filename or migrate to a skill.');});
 if(exists('.claude-plugin/plugin.json')){
  function plugin(s,p){
   if(/^initialPrompt:/m.test(header(s)))warn('initial',p,'Plugin agent uses initialPrompt.','Move startup guidance into the prompt body.');
   if(/\$CLAUDE_PLUGIN_ROOT\b/.test(s))warn('braces',p,'Unbraced plugin root reference.','Check the braced plugin variable syntax.');
  }
  each('agents',/\.md$/,plugin);
  for(const dir of list('skills'))file(dir+'/SKILL.md',plugin);
  config('hooks/hooks.json',(c,p)=>{
   const servers=parsed(read('.mcp.json'))?.mcpServers;
   for(const blocks of vals(c.hooks))for(const h of arr(blocks)){
    const name=str(h?.matcher).match(/^mcp__([\w-]+?)__/)?.[1];
    if(name&&obj(servers)&&Object.hasOwn(servers,name))warn('namespace',p,'Hook names an unqualified plugin MCP server.','Verify the plugin-qualified matcher.');
   }
  });
 }
 config('plugin.json',(c,p)=>{if(c.userConfig&&!c.$schema&&!exists('.claude-plugin/plugin.json'))warn('manifest',p,'Possible misplaced Claude plugin manifest.','Check the .claude-plugin directory.');});
 function review(s,p){
  if(p==='REVIEW.md'&&s.length>131072)warn('review-size',p,'Review file exceeds the Kiro byte limit.','Reduce it below 128 KiB.');
  if(p!=='REVIEW.md'&&s.length>150000)warn('review-child',p,'Nested review exceeds the review budget.','Reduce nested review content.');
  if(/\/tests?\//.test(p))warn('skip',p,'Review guidance inside a test directory may be skipped.','Move shared guidance to a parent directory.');
  if(/^@[\w.-]+\.md\s*$/m.test(s))warn('include',p,'A plain @ line may be ignored by the review service.','Verify the supported review include syntax.');
 }
 file('REVIEW.md',review);
 for(const dir of list('services'))for(const tail of ['/REVIEW.md','/tests/REVIEW.md'])file(dir+tail,review);
 // Skill folders and cross-client loading differences.
 each('.agents/checks',/\.md$/,(s,p)=>{
  const h=header(s);
  if(!/^name:\s*\S/m.test(h)||!s.replace(/^---\r?\n[\s\S]*?\r?\n---/,'').trim())warn('check',p,'Missing check name or instructions.','Add a descriptive name and a nonempty body.');
  if(/^severity-default:\s*(?!(?:low|medium|high|critical)\s*$)\w+/m.test(h))warn('severity',p,'Unrecognized check severity.','Choose low, medium, high or critical.');
 });
 if(exists('AGENTS.md'))each('docs',/\.md$/,(s,p)=>{
  if((read('AGENTS.md').includes(p)||read('AGENTS.md').includes('@docs/*.md'))&&/^globs:/m.test(header(s))&&/^[ \t]*- .*\[[^\]\n]*$/m.test(header(s)))warn('glob',p,'Unclosed glob character class.','Balance square brackets.');
 });
 function skill(s,p){
  const dir=p==='SKILL.md'?'':p.slice(0,-8);
  const h=header(s);
  if(fileSize){
   let total=0;
   for(const f of list(dir?dir.slice(0,-1):'.'))total+=fileSize(f)||0;
   if(total>30*1024*1024)warn('upload',p,'Top-level skill files exceed 30 MiB.','Review the complete upload size including subdirectories.');
  }
  if(/(?:\/(?:home|Users)\/[\w.-]+\/|[A-Za-z]:\\Users\\)/.test(s))warn('home',p,'Machine-specific home path in a skill.','Use relative paths.');
  if(/(?:scripts|references|assets)\\\w/.test(s))warn('slashes',p,'Backslash in a bundled path.','Use portable forward slashes.');
  if(/\bnpx\s+(?:-y\s+)?(?:@[\w-]+\/)?[\w.-]+(?=\s|[\x60]|$)/.test(s))warn('runner',p,'Package runner without a version.','Review and pin the intended package version.');
  if(/^See (?:references|docs)\/ for details\./im.test(s))warn('pointer',p,'Generic reference without a load condition.','Name the file and explain when to read it.');
  if(/^context:\s*fork/m.test(h)&&p.startsWith('.agents/'))warn('fork',p,'Shared skill uses a Claude-specific fork setting.','Verify portability before using it with Amp.');
  each(dir+'scripts',/\.(?:py|js|sh)$/,(t,f)=>{if(possibleSecret(t))warn('skill-secret',f,'Possible credential in a bundled script.','Remove the value and assess exposure.');});
  for(const path of ['reference','references'])each(dir+path,/\.md$/,(t,f)=>{
   if(lines(t)>300&&!/^#{1,3} .*contents/im.test(t.slice(0,1500)))warn('reference-length',f,'Long reference without an opening contents list.','Add a short table of contents.');
   if(s.includes(f.slice(dir.length)))for(const [,link] of t.matchAll(/\]\(([\w.-]+\.md)\)/g)){
    if(!s.includes(link)&&exists(dir+path+'/'+link))warn('chain',f,'Indirect skill reference.','Link required documents from SKILL.md.');
   }
  });
  if(!p.startsWith('.agents/'))return;
  if(exists(dir+'README.md'))warn('extra-doc',p,'Extra README in a skill folder.','Keep load instructions in SKILL.md.');
  if(p.split('/').length>8)warn('depth',p,'Deeply nested skill may not load.','Shorten the path under the skills directory.');
  if(exists(dir+'mcp.json')){
   if(/^mcpServers:/m.test(h))warn('double',p,'MCP servers defined in two locations.','Choose one source.');
   file(dir+'mcp.json',(raw,f)=>{
    let m;try{m=JSON.parse(raw);}catch{return warn('skill-json',f,'Invalid JSON in skill MCP file.','Check JSON formatting.');}
    if(!/^mcpServers:/m.test(h)&&vals(m).some(v=>obj(v)&&!v.includeTools))warn('tools',f,'Server has no tool filter.','Select the specific tools required by this skill.');
   });
  }
  file(dir+'agents/openai.yaml',(t,f)=>{if(/^\s*icon_small:\s*["']?\//m.test(t))warn('icon',f,'Absolute skill icon path.','Use a relative path under assets.');});
 }
 file('SKILL.md',skill);
 for(const dir of ['.agents/skills','.claude/skills']){
  let total=0;
  function walk(folder,level){
   for(const name of list(folder)){
    if(files<=0||dirs<=0){limit();return;}
    if(exists(name+'/SKILL.md')){
     file(name+'/SKILL.md',(s,p)=>{total+=header(s).length;skill(s,p);});
     if(dir==='.claude/skills'&&exists(name.replace('.claude/','.agents/')+'/SKILL.md'))warn('masked',name+'/SKILL.md','Same skill folder in two client roots.','Check which copy Amp will load.');
    }else if(level<6)walk(name,level+1);
   }
  }
  walk(dir,1);
  if(total>8000)warn(dir.startsWith('.claude')?'claude-catalog':'codex-catalog',dir,'Large combined skill metadata.','Shorten descriptions to leave context for the task.');
 }
 file('.codex/config.toml',(s,p)=>{
  if(/^model_provider\s*=/m.test(s))warn('provider',p,'Provider override in project configuration.','Review the active user-level provider selection.');
  if(/^\s*http_headers_helper\s*=\s*["']\./m.test(s))warn('helper',p,'Relative HTTP header helper.','Review the trusted absolute executable path.');
  if(/^\s*\[+hooks[.\]]/m.test(s))config('.codex/hooks.json',(c,f)=>{if(vals(c.hooks).length)warn('duplicate-hooks',f,'Two Codex hook sources in the same scope.','Consolidate and verify the active hooks.');});
 });
 each('.codex/prompts',/\.md$/,(_,p)=>moved(p,'prompt','Consider a shared skill instead of a project-local Codex prompt.'));
 if(exists('.codex-plugin/plugin.json')){
  if(!exists('plugin.json'))warn('codex-manifest','.codex-plugin/plugin.json','Only the compatibility manifest is present.','Check the portable plugin format before distributing.');
  config('.mcp.json',(c,p)=>{if(vals(c.mcpServers).some(v=>v?.clientSecret))warn('client-secret',p,'Client secret field in distributed configuration.','Keep authentication outside the plugin.');});
 }
 for(const p of ['codex/requirements.toml','etc/codex/requirements.toml'])file(p,s=>{
  if(/^prefix_rules\s*=.*decision\s*=\s*"allow"/m.test(s))warn('decision',p,'Permissive managed prefix rule.','Review prompt and forbidden decisions.');
  if(/^managed_dir\s*=/m.test(s)&&/^command\s*=.*\s\.\//m.test(s))warn('managed-path',p,'Relative script in managed hook.','Review the configured managed directory.');
  if(/^allowed_domains\s*=/m.test(s)&&/^\[experimental_network\.domains\]/m.test(s))warn('domains',p,'Legacy and current domain controls coexist.','Choose one supported representation.');
 });
 each('.cline/workflows',/\.md$/,(s,p)=>{
  if(!s.replace(/^---\r?\n[\s\S]*?\r?\n---/,'').trim())warn('steps',p,'Empty workflow body.','Add the workflow steps after metadata.');
  if(/^description:/m.test(header(s)))warn('workflow-meta',p,'Workflow description may be ignored.','Include the goal in the body.');
 });
 each('.cline/hooks',/\/(?:OnSave|PreCompact)\.sh$/,(_,p)=>warn('cline-event',p,'Unsupported Cline hook event.','Verify available lifecycle events.'));
 each('.clinerules/hooks',/\.sh$/,(_,p)=>warn('cline-name',p,'Hook has a shell suffix.','Check the exact event filename for the editor extension.'));
 moved('.clineignore','cline-ignore','Review actual access controls rather than relying on .clineignore.');
 config('cline_mcp_settings.json',(c,p)=>{if(vals(c.mcpServers).some(v=>v?.url&&!v.type))warn('cline-type',p,'Remote server has no explicit transport.','Verify the intended transport.');});
 file('.github/copilot-instructions.md',(s,p)=>{if(lines(s)>1000)warn('copilot-budget',p,'More than 1,000 lines of Copilot instructions.','Split into scoped guidance.');});
 each('.github/agents',/\.agent\.md$/,(s,p)=>{
  if(!/^description:\s*\S/m.test(header(s)))warn('agent-description',p,'Missing Copilot agent description.','Describe when to select this agent.');
  if(/\s/.test(p))warn('agent-file',p,'Whitespace in agent filename.','Use a short hyphenated filename.');
 });
 each('.github/prompts',/\.prompt\.md$/,(s,p)=>{
  const name=header(s).match(/^agent:\s*([\w-]+)\s*$/m)?.[1];
  if(name&&!['plan','ask','agent','edit'].includes(name)&&!exists('.github/agents/'+name+'.agent.md'))warn('prompt-agent',p,'Agent name not found in standard project agents.','Check custom agent names and user-level definitions.');
 });
 file('.github/workflows/copilot-setup-steps.yml',(s,p)=>{
  if(!/^\s+copilot-setup-steps:/m.test(s))warn('setup-job',p,'Missing named Copilot setup job.','Check the job identifier.');
  if(Number(s.match(/^\s*timeout-minutes:\s*(\d+)/m)?.[1])>=60)warn('setup-time',p,'Setup timeout reaches an hour.','Keep the job within 59 minutes.');
 });
 config('.github/plugin/plugin.json',(c,p)=>{
  if(!str(c.name).trim())warn('copilot-name',p,'Plugin name missing.','Provide a string name.');
  if(c.keywords!==undefined&&(!Array.isArray(c.keywords)||c.keywords.some(v=>typeof v!=='string')))warn('keywords',p,'Invalid plugin keywords.','Use a list of strings.');
  if(c.skills!==undefined)warn('copilot-skills',p,'Custom skills path in Copilot plugin.','Review the standard skills location.');
 });
 each('.',/\.agent\.md$/,(_,p)=>warn('agent-location',p,'Agent file at project root.','Check .github/agents for Copilot.'));
 each('.github/chatmodes',/\.chatmode\.md$/,(_,p)=>moved(p,'chatmode','Review conversion to an agent file.'));
 config('.copilot/mcp-config.json',(c,p)=>{if(vals(c.mcpServers).some(v=>v?.envFile))warn('copilot-env',p,'Portable MCP entry uses envFile.','Check supported environment configuration.');});
 moved('.cursorrules','cursor-old','Migrate to scoped .cursor/rules files.');
 each('.cursor/rules',/\.mdc$/,(s,p)=>{
  if(lines(s)>500)warn('cursor-lines',p,'Long Cursor rule.','Keep individual rules under 500 lines.');
  if(s.split('\x60\x60\x60').some((x,i)=>i%2&&lines(x)>40))warn('cursor-code',p,'Long inline code block.','Reference a maintained example.');
 });
 config('.cursor/hooks.json',(c,p)=>{
  if(arr(c.hooks?.afterFileEdit).some(v=>str(v?.command).startsWith('./hooks/')&&safe(v.command.slice(2))&&!exists(v.command.slice(2))&&exists('.cursor/'+v.command.slice(2))))warn('hook-root',p,'Script found under .cursor only.','Resolve hook paths from the project root.');
  if(arr(c.hooks?.beforeMCPExecution).some(v=>obj(v)&&v.failClosed!==true))warn('fail-open',p,'MCP gate may allow calls after a hook failure.','Review intended behavior on timeout.');
  if(arr(c.hooks?.sessionStart).length)warn('cloud',p,'Desktop session hook may not run in cloud agents.','Verify the cloud lifecycle separately.');
 });
 for(const dir of list('.cursor/skills'))file(dir+'/SKILL.md',(s,p)=>{if(/^globs:/m.test(header(s)))warn('cursor-glob',p,'Legacy skill glob field.','Review current skill activation settings.');});
 config('.cursor/cli.json',(c,p)=>{if(c.editor!==undefined)warn('editor',p,'Editor preferences in project CLI configuration.','Move personal settings to the user profile.');});
 config('.cursor/permissions.json',(c,p)=>{if(arr(c.mcpAllowlist).some(v=>typeof v==='string'&&!v.includes(':')))warn('allowlist',p,'Incomplete MCP allowlist entry.','Specify the server and tool separated by a colon.');});
 if(list('.cursor/agents').filter(p=>p.endsWith('.md')).length>=50)warn('cursor-count','.cursor/agents','Large Cursor agent collection.','Consolidate overlapping roles.');
 each('.cursor/agents',/\.md$/,(s,p)=>{if(s.trim().split(/\s+/).length>2000)warn('cursor-prompt',p,'Agent prompt exceeds 2,000 words.','Extract optional references.');});
 config('.cursor-plugin/plugin.json',(c,p)=>{
  if(c.name&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(str(c.name)))warn('cursor-plugin',p,'Nonstandard plugin name.','Use lowercase kebab-case.');
  if(/^(?:\/|.*\.\.\/)/.test(str(c.mcpServers)))warn('cursor-path',p,'MCP path may escape the plugin directory.','Keep packaged settings inside the plugin.');
 });
 file('.cursorignore',(s,p)=>{
  const globs=new Set();
  for(const row of s.split(/\r?\n/)){
   if(row.endsWith('/*'))globs.add(row.slice(0,-2));
   if(row.startsWith('!')&&globs.has(row.slice(1).split('/')[0])&&row.split('/').length>2)warn('negation',p,'Parent folder may remain excluded.','Re-include parent folders first.');
  }
 });
 file('.geminiignore',(s,p)=>{if(/^[^#\n]*\[[^\]\n]*$/m.test(s))warn('gemini-glob',p,'Unclosed glob in Gemini ignore file.','Balance square brackets.');});
 config('gemini-extension.json',(c,p)=>{
  if([].concat(c.contextFileName||[]).some(v=>safe(v)&&!exists(v)))warn('extension-doc',p,'Context file not found.','Check the extension context filename.');
 });
 file('.gemini/settings.json',(s,p)=>{
  for(const [,f] of s.matchAll(/\$GEMINI_PROJECT_DIR\/([\w./-]+\.(?:sh|py|js))\b/g))if(safe(f)&&!exists(f))warn('gemini-hook',p,'Referenced Gemini hook not found.','Correct the relative script path.');
 });
 each('.gemini/policies',/\.toml$/,(_,p)=>moved(p,'gemini-policy','Verify policy at an effective user or admin scope.'));
 if(exists('gemini-extension.json'))each('policies',/\.toml$/,(s,p)=>{if(/^decision\s*=\s*"allow"/m.test(s))warn('extension-policy',p,'Extension allow decision may be ignored.','Review effective Gemini policy.');});
 each('.kiro/steering',/\.md$/,(s,p)=>{
  if(s.length>50000&&!/^inclusion:\s*(manual|fileMatch)/m.test(header(s)))warn('steering-length',p,'Large always-loaded steering document.','Split into scoped steering rules.');
  for(const [,path] of s.matchAll(/#\[\[file:([\w./-]+)\]\]/g))if(safe(path)&&!exists(path))warn('steering-ref',p,'Missing steering reference.','Check the repository-relative target.');
 });
 const delegates=new Set();
 each('.kiro/agents',/\.json$/,s=>{for(const t of arr(parsed(s)?.tools))if(typeof t==='string'&&t.startsWith('subagent/'))delegates.add(t);});
 each('.kiro/agents',/\.json$/i,(s,p)=>{
  if(!p.endsWith('.json'))warn('kiro-case',p,'Non-lowercase configuration extension.','Use lowercase .json.');
  const c=parsed(s);if(!obj(c))return;
  if(c.toolsSettings?.subagent&&Array.isArray(c.tools)&&!c.tools.some(v=>/^(?:\*|subagent(?:\/.*)?)$/.test(str(v))))warn('subagent',p,'Subagent configuration without a corresponding tool.','Review the intended delegation settings.');
  const f=str(c.prompt).match(/^file:\/\/(?:\.\/)?([\w./-]+)$/)?.[1];
  if(safe(f)&&!exists(f)&&!exists('.kiro/agents/'+f))warn('prompt-path',p,'Agent prompt file missing.','Verify the relative prompt path.');
  if(str(c.description).length<12&&str(c.name)&&delegates.has('subagent/'+c.name))warn('sub-description',p,'Referenced subagent has little description.','Explain its role and selection criteria.');
 });
 if(exists('opencode.json')){
  if(fileSize?.('AGENTS.md')>524288)warn('oc-size','AGENTS.md','OpenCode may skip instructions over 512 KiB.','Split the document before relying on it.');
  if(!exists('AGENTS.md')&&exists('CLAUDE.md')&&/^[ \t]*opencode\s*=\s*["']2\.(?:[012]\.\d+|3\.0)["']/m.test(read('.agnix.toml')))warn('oc-fallback','CLAUDE.md','Pinned OpenCode version lacks Claude fallback.','Provide AGENTS.md for this version.');
 }
 config('.gemini/antigravity-cli/settings.json',(c,p)=>{
  if(vals(c.customModelsConfig?.customModels).some(m=>typeof m?.toolFormatterType==='string'&&!m.toolFormatterType.startsWith('TOOL_FORMATTER_TYPE_')))warn('formatter',p,'Nonstandard formatter enumeration.','Check the tool formatter constants for this client.');
 });
 config('.agents/mcp_config.json',(c,p)=>{
  if(vals(c.mcpServers).some(s=>s?.httpUrl!==undefined||s?.type==='sse'))warn('transport',p,'Unsupported Antigravity transport field.','Review serverUrl and supported transports.');
 });
 const v2=/^\s*kiro\s*=\s*["']2\./m.test(read('.agnix.toml'));
 if(v2)each('.kiro/agents',/\.md$/,(_,p)=>warn('kiro-v2-agent',p,'Markdown agent with Kiro 2.x pin.','Review the JSON agent format for this target.'));
 each('.kiro/hooks',/\.json$/,(s,p)=>{
  if(v2)warn('kiro-v2-hook',p,'Standalone hooks with Kiro 2.x pin.','Verify support for this hook location.');
  if(/[A-Z_]/.test(p))warn('kiro-hook-name',p,'Nonstandard hook filename.','Use lowercase kebab-case.');
  for(const h of arr(parsed(s)?.hooks)){
   for(const [event,id] of [['PreCompact','compact'],['PermissionRequest','request']])if(h?.trigger===event)warn(id,p,event+' requires recent Kiro CLI support.','Verify the installed version before relying on this trigger.');
   if(h?.trigger==='PreToolUse'&&/\bupdatedInput\b/.test(str(h.action?.command)))warn('rewrite',p,'Hook depends on input rewriting.','Verify updatedInput support on the target version.');
  }
 });
 moved('.kiro/settings/permissions.yaml','kiro-policy','Check the effective Kiro permission policy location.');
 for(const dir of list('.kiro/powers')){
  file(dir+'/POWER.md',(_,p)=>{
   moved(p,'legacy-power','Review migration to the plugin format.');
   config(dir+'/mcp.json',(c,f)=>{if(!obj(c.mcpServers))warn('power-map',f,'Power has no MCP server map.','Use the mcpServers object.');});
  });
 }
 for(const dir of list('.kiro/powers/installed')){
  config(dir+'/mcp.json',(c,p)=>{
   if(!str(c.$schema).startsWith('https://agent-plugins.org/schemas/'))warn('power-schema',p,'Missing plugin schema reference.','Check the Agent Plugins MCP schema.');
   if(c.inputs!==undefined)warn('power-inputs',p,'Unsupported inputs section.','Check portable MCP definitions.');
   if(vals(c.mcpServers).some(v=>!v?.type))warn('power-type',p,'Missing server transport type.','Set an explicit supported transport.');
  });
  for(const f of list(dir+'/skills'))if(/[A-Z_]/.test(f.split('/').pop())&&exists(f+'/SKILL.md'))warn('power-skill',f,'Plugin skill name may be skipped.','Use lowercase kebab-case.');
 }
 const top=entries?entries('.').filter(e=>e.isDirectory()&&!e.name.startsWith('.')&&!['node_modules','vendor','dist','target','build'].includes(e.name)).map(e=>e.name).sort().slice(0,40):[];
 for(const f of top){
  if(exists(f+'/REVIEW_RULES.yaml'))warn('review-root',f+'/REVIEW_RULES.yaml','Nested review rules may be skipped.','Review the root REVIEW_RULES.yaml file.');
  if(!exists('AGENTS.md')&&exists(f+'/AGENTS.md'))warn('nested',f+'/AGENTS.md','Nested instructions without a root guide.','Consider a root guide for shared commands.');
 }
 for(const prefix of ['',...top.map(n=>n+'/')]){
  const p=prefix+'AGENTS.md';
  if(exists(p)&&exists(prefix+'CLAUDE.local.md')&&!/precedence|priority|CLAUDE\.local\.md/i.test(read(p)))warn('precedence',p,'Shared and local instructions without explicit precedence.','Document which guidance takes priority.');
 }
 each('.kiro/workflows',/\.workflow\.ya?ml$/,(s,p)=>{
  if(/type:\s*repeat\b/.test(s)&&!/\bmaxIterations:/.test(s))warn('iterations',p,'Repeat without an iteration cap.','Set a bounded maxIterations value.');
  if(/^\s*stopWhen:\s*\w+\s*$/m.test(s))warn('stop',p,'Unqualified stop condition.','Check the watch identifier and termination field.');
  if(exists(p.replace(/ya?ml$/,'json')))warn('recipe',p,'Two workflow formats share a name.','Choose a single workflow definition.');
 });
 each('.kiro/workflows',/\.workflow\.json$/,(s,p)=>{
  for(const step of arr(parsed(s)?.steps)){
   if(step?.type==='parallel'&&arr(step.branches).some(b=>b?.completion))warn('parallel',p,'Interactive completion in a parallel branch.','Move the decision to a sequential step.');
   if(step?.type==='watch'&&step.handler==='command'&&Number(step.config?.pollIntervalSec)<10)warn('poll',p,'Short command polling interval.','Check the supported polling minimum.');
   const f=str(step?.stopCondition?.fileCheck?.path);
   if(step?.type==='repeat'&&f&&!JSON.stringify(step.steps||[]).includes(f))warn('loop',p,'Stop file not referenced in loop steps.','Verify how the status file is written.');
  }
 });
 function mcp(c,p){
  for(const server of vals(c.mcpServers)){
   if(vals(server?.headers).some(v=>/^(?:Basic|Bearer)\s+[a-z0-9._+-]{8,}/i.test(str(v))))warn('header',p,'Possible literal credential in server headers.','Review secret storage and rotate exposed credentials.');
   if(arr(server?.args).some(v=>/^\/(?:(?:Users|home)\/[^/]+\/?)?$/.test(str(v))))warn('broad',p,'Server argument includes a home or filesystem root.','Scope the server to the required project folder.');
  }
  for(const tool of (obj(c.inputSchema)?[c]:arr(c.tools))){
   if(str(tool?.description).length>4096)warn('description',p,'Long tool description may be truncated.','Put essential constraints first.');
   const schema=tool?.inputSchema;
   if(!obj(schema))continue;
   if(vals(schema.properties).some(v=>v?.['x-mcp-header']!==undefined&&v.type!=='string'))warn('parameter',p,'Non-string MCP header parameter.','Check the header annotation and parameter type.');
   if(schema.type==='object'&&!vals(schema.properties).length&&schema.additionalProperties!==false)warn('extra',p,'Open-ended schema without named parameters.','If this tool takes no arguments, consider rejecting extra properties.');
  }
 }
 each('.',/(?:\.mcp|mcp-tools)\.json$/,(s,p)=>{const c=parsed(s);if(obj(c))mcp(c,p);});
 config('opencode.json',(c,p)=>{
  if(arr(c.instructions).some(f=>safe(f)&&!exists(f)))warn('oc-path',p,'Instruction file not found.','Check local instruction paths.');
  if(vals(c.mcp?.servers).filter(obj).length>8)warn('oc-count',p,'More than eight configured MCP servers.','Disable unused tools to conserve context.');
  if(c.update!==undefined)warn('oc-update',p,'Global update option in project settings.','Review the global configuration.');
  if(arr(c.permissions).some(v=>v?.action==='bash'))warn('oc-action',p,'Legacy bash permission action.','Check shell action support for OpenCode 2.');
  if(obj(c.permission?.bash)&&Object.keys(c.permission.bash).some(k=>k.includes(' ')&&!k.includes('*')))warn('oc-match',p,'Exact shell pattern excludes commands with extra arguments.','Verify the intended match without broadening permissions.');
 });
 each('.windsurf/workflows',/\.md$/,(s,p)=>{if(!s.trim())warn('empty',p,'Empty workflow.','Add the workflow steps.');});
 moved('.windsurfrules','windsurf-old','Review migration to a scoped rule file.');
 moved('.windsurf/hooks.json','windsurf-hook','Check precedence with .devin/hooks.json.');
 each('.devin/workflows',/\.md$/,(_,p)=>warn('devin',p,'Legacy workflow may not run under Devin Local.','Check the active agent before relying on this workflow.'));
 file('.codeium/windsurf/memories/global_rules.md',(s,p)=>{if(s.length>6000)warn('global',p,'Global rules exceed 6,000 characters.','Move project guidance into scoped rules.');});
};
