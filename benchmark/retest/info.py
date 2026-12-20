"""Explore alternate contexts without silently replacing the fixed catalog."""
from catalog import base,rules,csv,subprocess,tempfile,Path,json,concurrent
assert __debug__
index={r['id']:r for r in rules}
cases=[r for r in csv.DictReader(open('before.csv',encoding='utf-8-sig')) if r['review']=='unconfirmed']
assert len(cases)==375
alternates={
 'cursor':['.cursor/hooks.json','.cursorrules','.cursor/commands/check.md','.cursor/agents/example.md'],
 'copilot':['.github/instructions/example.instructions.md','.github/prompts/example.prompt.md','.github/agents/example.agent.md'],
 'codex':['AGENTS.md','AGENTS.override.md','.codex/hooks.json','.codex/agents/example.toml'],
 'kiro-hooks':['.kiro/hooks/check.json','.kiro/agents/example.json'],
 'kiro-settings':['.kiro/settings/kiro.json','.kiro/settings.json'],
 'kiro-powers':['.kiro/powers/example/mcp.json'],
 'opencode':['AGENTS.md','opencode.jsonc','.opencode/agents/example.md','.opencode/commands/example.md'],
 'claude-memory':['.claude/rules/example.md','.claude/CLAUDE.md'],
 'claude-hooks':['.claude/hooks.json'],
 'claude-plugins':['.claude-plugin/marketplace.json'],
 'gemini-cli':['GEMINI.md','.gemini/commands/example.toml'],
 'windsurf':['.windsurfrules','.windsurf/workflows/example.md'],
 'agent-skills':['.agents/skills/example/SKILL.md','.claude/skills/example/SKILL.md']}
pending={r['id'] for r in csv.DictReader(open('recheck.csv')) if not r['trigger_path']}
cases=[r for r in cases if r['id'] in pending]
assert len(cases)==309
more={'cursor':['.cursor/environment.json','.cursor/rules/example.md','.cursor/mcp.json'],
      'copilot':['.github/hooks/example.json','.github/copilot/settings.json'],
      'kiro-settings':['.kiro/settings/cli.json','.kiro/settings/kiro-cli.json','.kiro/settings/cli-settings.json'],
      'gemini-cli':['gemini-extension.json','.gemini/extensions/example/gemini-extension.json'],
      'claude-plugins':['.claude-plugin/plugin.json'],
      'codex':['.codex/config.toml','.codex/skills/example/SKILL.md'],
      'kiro-powers':['.kiro/powers/example/steering/rules.md'],
      'kiro-hooks':['.kiro/hooks/check.kiro.hook','.kiro/hooks/hooks.json'],
      'mcp':['.cursor/mcp.json','mcp.json'],
      'opencode':['.opencode/opencode.json','.opencode/agent/example.md'],
      'claude-memory':['.claude/CLAUDE.local.md','CLAUDE.local.md']}
for k,v in more.items():alternates.setdefault(k,[]).extend(v)
def check(row):
    r=index[row['id']]
    attempts=errors=0
    for name in dict.fromkeys([row['test_path'],*alternates.get(row['category'],[])]):
        attempts+=1
        with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
            f=Path(tmp)/name
            f.parent.mkdir(parents=True,exist_ok=True)
            (Path(tmp)/'.agnix.toml').write_text('severity = "Info"\n')
            def scan(k):
                f.write_text(r[k+'_example'])
                p=subprocess.run([base/'isolated',base/'agnix','--format','json',name],cwd=tmp,capture_output=True,timeout=12)
                if p.returncode not in (0,1):raise ValueError()
                return {d['rule'] for d in json.loads(p.stdout)['diagnostics']}
            try:
                if r['id'] in scan('bad')-scan('good'):return [r['id'],attempts,errors,name]
            except (ValueError,KeyError,subprocess.TimeoutExpired):errors+=1
    return [r['id'],attempts,errors,'']
with open('info.csv','w') as f,concurrent.futures.ThreadPoolExecutor(4) as pool:
    out=csv.writer(f)
    out.writerow(['id','path_attempts','failed_attempts','trigger_path'])
    for i,result in enumerate(pool.map(check,cases)):
        out.writerow(result)
        if i%25==0:f.flush()
