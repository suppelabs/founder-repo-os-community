"""Offline proxy test. IDs only, never execute a fixture or copy text to output."""
import json,sys,tempfile,subprocess,hashlib,concurrent.futures,csv,os
from pathlib import Path
assert __debug__
base=Path.cwd()
data=Path('rules.json').read_bytes()
rules=json.loads(data)['rules']
assert len(rules)==len(set(r['id'] for r in rules))==788
paths=dict(zip("""agent-skills agents-md amp-checks amp-skills antigravity claude-agents claude-hooks claude-marketplaces claude-mcp claude-memory claude-output-styles claude-plugins claude-review claude-settings claude-skills cline cline-skills codex codex-skills copilot copilot-skills cross-platform cursor cursor-skills gemini-agents gemini-cli grok kiro-agents kiro-hooks kiro-ignore kiro-mcp kiro-permissions kiro-powers kiro-review kiro-settings kiro-skills kiro-steering kiro-workflows mcp opencode opencode-skills pi prompt-engineering references version-awareness windsurf windsurf-skills xml""".split(),
"""skills/example/SKILL.md AGENTS.md .amp/settings.json .amp/skills/example/SKILL.md .agent/rules/example.md .claude/agents/example.md .claude/settings.json .claude-plugin/marketplace.json .mcp.json CLAUDE.md .claude/output-styles/example.md .claude-plugin/plugin.json CLAUDE.md .claude/settings.json .claude/skills/example/SKILL.md .clinerules/example.md .cline/skills/example/SKILL.md .codex/config.toml .codex/skills/example/SKILL.md .github/copilot-instructions.md .github/skills/example/SKILL.md AGENTS.md .cursor/rules/example.mdc .cursor/skills/example/SKILL.md .gemini/agents/example.md .gemini/settings.json .grok/settings.json .kiro/agents/example.json .kiro/hooks/example.kiro.hook .kiroignore .kiro/settings/mcp.json .kiro/settings/permissions.json .kiro/powers/example/POWER.md .kiro/steering/example.md .kiro/settings/settings.json .kiro/skills/example/SKILL.md .kiro/steering/example.md .kiro/workflows/example.md .mcp.json opencode.json .opencode/skills/example/SKILL.md .pi/settings.json CLAUDE.md CLAUDE.md AGENTS.md .windsurf/rules/example.md .windsurf/skills/example/SKILL.md CLAUDE.md""".split()))
def run(r):
 name=paths[r['category']]
 row=[r['id'],r['category'],r['name'],name]
 if not all(isinstance(r.get(k),str) for k in ('good_example','bad_example')):return row+['no_pair','','']
 def inspect(k):
  with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
   f=Path(tmp)/name
   f.parent.mkdir(exist_ok=True,parents=True)
   f.write_text(r[k])
   def call(*args):
    p=subprocess.run([base/'isolated',*args],cwd=tmp,capture_output=True,timeout=12)
    if p.returncode not in (0,1):raise ValueError()
    return json.loads(p.stdout)
   a=call(base/'agnix','--format','json','.')
   b=call(base/'frc','--json','--apple-git')
   return {d['rule'] for d in a['diagnostics']},{d['id'] for d in b['diagnostics']}
 try:
  ga,gf=inspect('good_example');ba,bf=inspect('bad_example')
  return row+['triggered' if r['id'] in ba-ga else 'unconfirmed',','.join(sorted(bf-gf)),','.join(sorted(gf-bf))]
 except Exception:return row+['error','','']
if __name__=='__main__':
 print(hashlib.sha256(data).hexdigest(),flush=True)
 with open('catalog.csv','w') as f,concurrent.futures.ThreadPoolExecutor(4) as pool:
  out=csv.writer(f);out.writerow(['id','category','title','test_path','agnix_target','frc_bad_only','frc_good_only'])
  for i,row in enumerate(pool.map(run,rules)):
   out.writerow(row)
   if i%50==0:f.flush();print(i,flush=True)
