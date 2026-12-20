"""Static examples only. Reconstruct missing path or envelope identically for both tools."""
from catalog import base,rules,csv,subprocess,tempfile,Path,json,concurrent
import sys
pending={r['id'] for r in csv.DictReader(open('info.csv')) if not r['trigger_path']}
assert len(pending)==284
def variants(key):
    for prefix,path in [
        ('CDX-PL-',' .codex-plugin/plugin.json plugin.json .mcp.json'),
        ('CDX-REQ-','.codex/requirements.toml'),('CDX-AG-','AGENTS.md'),
        ('CDX-RL-','.codex/rules/default.rules'),('KR-WF-','.kiro/workflows/example.json .kiro/workflows/example.workflow.json'),
        ('KR-PW-','.kiro/powers/example/plugin.json .kiro/powers/example/mcp.json'),
        ('GRK-WF-','.grok/workflows/example.ts'),('OC-AGM-','AGENTS.md'),('OC-TUI-','tui.json .opencode/tui.json'),
        ('CC-HK-','.claude/hooks.json'),('AMP-','amp.json .amp/settings.json'),
        ('CUR-','.cursor/cli.json .cursor/cli-config.json .cursor/commands/test.md'),('COP-','.github/agents/example.agent.md'),
        ('GM-','.gemini/policies/example.toml'),('WS-','.windsurf/workflows/example.md')]:
        if key.startswith(prefix):
            for name in path.split():yield name,'literal'
    if key.startswith(('OC-AG-','OC-DEP-006')):
        for name in ['.opencode/agents/example.md','.opencode/agent/example.md']: yield name,'frontmatter'
    if key.startswith('OC-TUI-'):yield 'tui.json','object'
    if key=='CDX-PL-009':yield '.codex-plugin/plugin.json','length'
def wrap(s,mode):
    if mode=='frontmatter':return '---\ndescription: Check documentation\n'+s+'\n---\nReview project documentation.\n'
    if mode=='object':return '{'+s+'}'
    if mode=='length':return s.replace('<500+ character prompt string>','a'*501)
    return s
def check(r):
    for name,mode in variants(r['id']):
        with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
            p=Path(tmp)/name
            p.parent.mkdir(parents=True,exist_ok=True)
            (Path(tmp)/'.agnix.toml').write_text('severity = "Info"\n')
            def scan(k):
                p.write_text(wrap(r[k+'_example'],mode))
                if '--ours' in sys.argv:cmd,field=[base/'frc','--json','--apple-git'],'id'
                else:cmd,field=[base/'agnix','--format','json',name],'rule'
                proc=subprocess.run([base/'isolated',*cmd],cwd=tmp,capture_output=True,timeout=12)
                if proc.returncode not in (0,1):raise ValueError((r['id'],proc.returncode))
                return {d[field] for d in json.loads(proc.stdout)['diagnostics']}
            bad,good=scan('bad'),scan('good')
            yield [r['id'],name,mode,' '.join(sorted(bad-good)),' '.join(sorted(good-bad))]
if __name__=='__main__':
    with open('ours.csv' if '--ours' in sys.argv else 'peer.csv','w') as f,concurrent.futures.ThreadPoolExecutor(3) as pool:
        out=csv.writer(f)
        out.writerow(['id','path','mode','delta','reverse'])
        for rows in pool.map(lambda r:list(check(r)),[r for r in rules if r['id'] in pending]):out.writerows(rows)
