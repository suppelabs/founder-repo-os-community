"""Recheck the 201 unresolved literal pairs with Info, tool filtering and full-tree discovery."""
from catalog import base,paths,rules,csv,subprocess,tempfile,Path,json,concurrent
import sys
if not __debug__:raise RuntimeError('Assertions required')
pending={r['id'] for r in csv.DictReader(open('tree-remaining.csv'))}
assert len(pending)==201
def check(r):
    key,cat=r['id'],r['category']
    target={'claude':'claude-code','codex':'codex','grok':'grok-code','kiro':'kiro','cursor':'cursor'}.get(cat.split('-')[0],'generic')
    name=paths[cat]
    for prefix,value in [('CDX-AG-','AGENTS.md'),('GRK-WF-','.grok/workflows/demo.js'),('KR-RV-','REVIEW_RULES.yaml'),('CC-RV-','REVIEW.md'),('KR-PM-','.kiro/settings/permissions.yaml'),('KR-WF-','.kiro/workflows/demo.workflow.json'),('CC-AG-','.claude/agents/my-agent.md'),('CDX-REQ-','.codex/requirements.toml'),('CC-HK-','.claude/settings.json')]:
        if key.startswith(prefix):name=value
    def scan(k):
        with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
            p=Path(tmp)/name
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_text(r[k+'_example'])
            (Path(tmp)/'.agnix.toml').write_text('severity = "Info"\n')
            if '--ours' in sys.argv:cmd,field=[base/'frc','--json','--apple-git'],'id'
            else:cmd,field=[base/'agnix','--format','json','--target',target,'.'],'rule'
            proc=subprocess.run([base/'isolated',*cmd],cwd=tmp,capture_output=True,timeout=12)
            if proc.returncode not in (0,1):raise ValueError((key,proc.returncode))
            return {d[field] for d in json.loads(proc.stdout)['diagnostics']}
    good,bad=scan('good'),scan('bad')
    return [key,target,name,' '.join(sorted(bad-good)),' '.join(sorted(good-bad)),key in bad,key in good]
with open('target-ours.csv' if '--ours' in sys.argv else 'target-peer.csv','w') as f,concurrent.futures.ThreadPoolExecutor(3) as pool:
    out=csv.writer(f)
    out.writerow(['id','target','file','delta','reverse','bad_hit','good_hit'])
    rows=list(pool.map(check,[r for r in rules if r['id'] in pending]))
    assert len(rows)==len(pending)
    out.writerows(rows)
    print([r[0] for r in rows if r[5] and not r[6]])
