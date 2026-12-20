"""Paired replay in an isolated laboratory, after upstream.py."""
from rem import *
import sys, hashlib
assert hashlib.sha256(Path('pi-theme.json').read_bytes()).hexdigest()=='22a314dc5b46af77bb7bdd41b44e0f22aa8a8ebde8d46ebbba22f0ef275ccd20'
assert hashlib.sha256(Path('rules.json').read_bytes()).hexdigest()=='13bd83c195a192e2d53b119089d55bbee42663f8406f6f5cb7902dc3c4a212c3'
prior='--prior' in sys.argv
import runpy
clients=runpy.run_path('clients-pairs.py')['cases']
def trees(k,r,b):
 s=r.get(('bad' if b else 'good')+'_example') or ''
 def choose(x,y):return y if b else x
 def one(p,v):return {p:v}
 if k=='AS-015':return {'.claude/skills/demo/SKILL.md':'---\nname: demo\ndescription: Check demo files\n---\nBody','.claude/skills/demo/big.bin':'X'*choose(100,30*1024*1024+1)}
 if k=='XP-008':return {'.cursor/rules/test.mdc':'# Instructions','CLAUDE.md':choose('# Project','# Project\n@docs/guide.md'),'docs/guide.md':'# Guide'}
 if k=='CC-AG-017':return one('.claude/agents/demo.md','---\nname: demo\ndescription: Review changes\nmaxTurns: '+choose('10','0')+'\n---\nReview.')
 if k=='CC-PL-002':return {'.claude-plugin/plugin.json':'{"name":"demo"}',choose('commands','.claude-plugin/commands')+'/demo.md':'Review'}
 if k=='CC-PL-015':return {'.claude-plugin/plugin.json':choose('{"name":"demo"}','{"name":"demo","commands":"./other"}'),'commands/demo.md':'Review'}
 if k=='CC-PL-011':return one('.claude-plugin/plugin.json',choose('{"name":"demo"}','{"name":"demo","lspServers":{"demo":{"command":"node"}}}'))
 if k=='CC-SK-019':return one('.claude/skills/demo/SKILL.md','---\nname: demo\ndescription: Review\npaths: '+choose('["src/*"]','""')+'\n---\nReview')
 if k in ['CDX-CFG-017','CDX-CFG-018','CDX-APP-002']:return one('.codex/config.toml',choose('',{'CDX-CFG-017':'history','CDX-CFG-018':'tui','CDX-APP-002':'skills'}[k]+' = 42'))
 if k=='CDX-CFG-025':return one('.codex/config.toml',choose('service_tier = "fast"',s))
 if k=='CDX-PL-001':return one(choose('.codex-plugin/plugin.json','plugin.json'),'{"name":"sample","version":"1.0.0","$schema":"https://agent-plugins.org/schemas/2.0.0/plugin.schema.json"}')
 if k=='KR-AG-028':return one('.kiro/agents/demo.md','---\ndescription: Review sample changes\n---\nReview')
 if k=='KR-HK-025':return one('.kiro/hooks/demo.json','{"hooks":{}}')
 if k=='PI-MCP-003':return one('.pi/mcp.json',choose('{"mcpServers":{}}','{"mcpServers":{"api":{"url":"https://example.org","auth":{"provider":"anthropic"}}}}'))
 if k=='PI-TH-001':return one('.pi/themes/demo.json',choose(json.dumps({'name':'demo','colors':dict.fromkeys(json.load(open('pi-theme.json'))['properties']['colors']['required'],'#112233')}),'{}'))
 if k=='AGY-CFG-005':return one('.gemini/antigravity-cli/settings.json',choose('{}','{"customModelsConfig":{"customModels":{"test":{"modelName":"gemini-api://example.org/models/demo","toolFormatterType":"future-formatter"}}}}'))
 if k=='AGY-RL-004':return one('.agents/rules.json',choose('{"entries":[]}','{"entries":[{"path":42}]}'))
 if k=='GRK-AG-003':return one('.grok/roles/demo.toml',choose('','description = 42'))
 if k=='GRK-AG-004':return {'.grok-plugin/plugin.json':'{"name":"demo"}','agents/demo.md':'---\nname: demo\ndescription: Review changes\n'+choose('','hooks: {}\n')+'---\nReview'}
 if k.startswith('WS-HK'):return one('.windsurf/hooks.json',s)
 if k.startswith('CC-HK'):return one('.claude/settings.json','{"hooks":{"PreToolUse":[{"matcher":"Bash","hooks":['+s+']}]}}')
 if k.startswith('CC-SET'):return one('etc/claude-code/managed-settings.json',s)
 if k.startswith('OC-TUI'):return one('opencode.json','{'+s+'}' if k.endswith('001') else '{"tui":{'+s+'}}')
 if k=='OC-LSP-002':return one('opencode.json','{"lsp":{"foo":{"command":["demo"],'+s+'}}}')
 if k=='OC-DEP-005':return one('opencode.json',choose('{}','{"theme":"dark"}'))
 if k=='AGM-009':return {'.git/HEAD':'ref: refs/heads/main\n','pkg/AGENTS.md':'# Local notes',**choose({'AGENTS.md':'# Root'}, {})}
 if k=='CUR-020':return one('.cursor/rules/test.'+choose('mdc','md'),'# Instructions')
 if k=='WS-002':return one('.windsurf/rules/demo.md','---\ntrigger: always_on\n---\n'+('Text '*choose(3,3500)))
 if k=='CC-MEM-004':return {'CLAUDE.md':s,'package.json':'{"scripts":{"test":"node --test","build":"tsc"}}'}
 if k=='CC-MEM-010':return {'CLAUDE.md':s,'README.md':r['bad_example']}
 if k=='CC-MEM-020':return {'.git/HEAD':'ref: refs/heads/main\n','.gitignore':choose('CLAUDE.local.md\n',''),'CLAUDE.local.md':'# Notes'}
 if k.startswith('CDX-REQ'):return one('etc/codex/requirements.toml',s)
 if k.startswith('CC-AG'):return one('.claude/agents/my-agent.md',s.replace('max-turns','maxTurns').replace('isolation: full','isolation: worktree'))
 if k=='CC-RV-002':return {'CLAUDE.md':'# Project\n','services/billing/REVIEW.md':'Review code. '*choose(5,13000)}
 if k=='CC-RV-004':return {'CLAUDE.md':'# Project\n','REVIEW.md':'\n'.join('- [doc](src/doc%d.ts)'%i for i in range(choose(1,72)))}
 if k=='AS-009':return one('.codex/skills/review-pr/SKILL.md',s)
 if k=='AMP-SK-001':return one('.agents/skills/my-skill/SKILL.md',s.replace('model: opus','context: fork'))
 if k=='GRK-HK-004':return one('.grok/hooks/guard.json',s)
 if k=='GRK-WF-003':return one('.grok/workflows/survey.js',s)
 if k in ['GRK-CFG-004','GRK-CFG-005','GRK-CFG-006']:return one('.grok/config.toml',choose('',{'004':'[ui]\nsimple_mode=true','005':'[ui]\ndisable_bypass_permissions_mode=true','006':'[[version_overrides]]\nminimum_version="bad"'}[k[-3:]]))
 if k.startswith('GRK-SBX'):return one('.grok/sandbox.toml',choose('', '[profiles.strict]' if k.endswith('1') else 'profiles = 42'))
 if k=='AGY-CFG-003':return one('.gemini/antigravity-cli/settings.json',choose('{}','{"hooks":{}}'))
 if k=='AGY-CFG-005':return one('.gemini/antigravity-cli/settings.json',choose('{}','{"toolFormatterType":"unknown"}'))
 if k=='AGY-MCP-002':return one('.agents/mcp_config.json',choose('{"mcpServers":{}}','{"mcpServers":{"x":{"httpUrl":"https://example.org"}}}'))
 if k=='OC-AGM-004':return {'.opencode/README.md':'# Demo','opencode.json':'{}','AGENTS.md':'x'*choose(20,540000)}
 if k=='OC-AGM-003':return {'opencode.json':'{}',choose('AGENTS.md','CLAUDE.md'):'# Demo'}
 if k in clients:return clients[k][b]
 return one(paths[r['category']],s)
def scan(r):
 k=r['id'];result=[k]
 for tool,args,field in [('agnix',['--format','json','.'],'rule'),('frc',['--apple-git','--json'],'id')]:
  vals=[]
  for b in [0,1]:
   with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
    for name,s in trees(k,r,b).items():
     p=Path(tmp)/name;assert p.resolve().is_relative_to(Path(tmp).resolve());p.parent.mkdir(parents=True,exist_ok=True);p.write_text(s)
    (Path(tmp)/'.agnix.toml').write_text('severity = "Info"\n'+('[tool_versions]\nkiro = "'+('2.32.1' if b else '3.0.0')+'"\n' if k.startswith('KR-') else '[tool_versions]\nopencode="2.3.0"\n' if k=='OC-AGM-003' else 'tools=["amp"]\n' if k=='AMP-SK-001' else ''))
    proc=subprocess.run([base/'isolated',base/('prior' if prior and tool=='frc' else tool),*args],cwd=tmp,capture_output=True,timeout=12)
    if proc.returncode not in (0,1):raise ValueError((k,proc.returncode))
    vals.append({d[field] for d in json.loads(proc.stdout)['diagnostics']})
  result.extend([' '.join(sorted(vals[1]-vals[0])),' '.join(sorted(vals[0]-vals[1])),k in vals[1],k in vals[0]])
 return result
with open('baseline-final.csv' if prior else 'focused.csv','w') as f,concurrent.futures.ThreadPoolExecutor(4) as pool:
 out=csv.writer(f);out.writerow('id peer reverse bad good ours reversed badId goodId'.split())
 out.writerows(pool.map(scan,[r for r in rules if r['id'] in missing or r['id'].startswith('WS-HK')]))
