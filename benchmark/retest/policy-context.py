"""Static examples only. Reconstruct missing path or envelope identically for both tools."""
from catalog import base,rules,csv,subprocess,tempfile,Path,json,concurrent
import sys
pending={r['id'] for r in csv.DictReader(open('remaining.csv'))}
assert len(pending)==242
def variants(key):
    for prefix,path in [
        ('KR-PM-','.kiro/settings/permissions.yaml .kiro/settings/permissions.yml'),
        ('KR-RV-','.kiro/REVIEW_RULES.yaml REVIEW_RULES.yaml .kiro/review/REVIEW_RULES.yaml'),
        ('KR-MCP-','mcp.json .kiro/powers/example/mcp.json'),
        ('PI-MCP-','.pi/mcp.json'),('CC-PL-','.lsp.json settings.json .claude-plugin/settings.json'),
        ('XP-SK-','.claude/skills/build-helper/SKILL.md skills/build-helper/SKILL.md'),
        ('CC-AG-','.claude/agents/my-agent.md'),('CC-MEM-','CLAUDE.md'),
        ('AS-','skills/code-review/SKILL.md .agents/skills/code-review/SKILL.md'),
        ('CC-RV-','REVIEW.md'),('KIRO-','.kiro/steering/readme.md'),
        ('KR-AG-','.kiro/agents/example.md'),('KR-HK-','.kiro/hooks/pre.json'),
        ('OC-','.opencode/opencode.jsonc'),('GRK-HK-','.grok/hooks.json')]:
        if key.startswith(prefix):
            for name in path.split():yield name,'literal'
def wrap(s,mode):return s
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
    with open('policy-ours.csv' if '--ours' in sys.argv else 'policy-peer.csv','w') as f,concurrent.futures.ThreadPoolExecutor(3) as pool:
        out=csv.writer(f)
        out.writerow(['id','path','mode','delta','reverse'])
        for rows in pool.map(lambda r:list(check(r)),[r for r in rules if r['id'] in pending]):out.writerows(rows)
