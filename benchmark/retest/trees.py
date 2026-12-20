"""Reconstructed trees, static and isolated. Each path is authored locally."""
from catalog import base,rules,csv,subprocess,tempfile,Path,json,concurrent
import sys
if not __debug__:raise RuntimeError('Assertions required')
idx={r['id']:r for r in rules}
pending={r['id'] for r in csv.DictReader(open('policy-remaining.csv'))}
assert len(pending)==225
cases={}
def pair(key,ok,bad):
    assert key in pending and key not in cases,key
    cases[key]=(ok,bad)
def example(key,path,common=None):
    a,b=[{**(common or {}),path:idx[key][s+'_example']} for s in ('good','bad')]
    pair(key,a,b)
text='# Project guidelines\nUse npm test to verify changes.\n'
agent='---\nname: reviewer\ndescription: Reviews source code\n---\nReview the current changes.\n'
def skill(name):
    return '---\nname: '+name+'\ndescription: Review source files for consistency\n---\nRead the repository guidelines.\n'
pair('AGM-008',{'AGENTS.md':text},{'AGENT.md':text})
nested={'packages/api/AGENTS.md':text}
pair('AGM-009',{**nested,'AGENTS.md':text},nested)
override={'services/payments/AGENTS.override.md':text}
pair('CDX-AG-008',override,{**override,'services/payments/AGENTS.md':text})
pair('CDX-AG-009',{'AGENTS.md':'abc\n'*1024},{'AGENTS.md':'abc\n'*10240})
pair('CDX-AG-010',{'AGENTS.md':'abc\n'*5120,'app/AGENTS.md':'abc\n'*1024},{'AGENTS.md':'abc\n'*5120,'app/AGENTS.md':'abc\n'*3840})
example('CDX-AG-005','AGENTS.md',{'docs/style.md':text})
example('CDX-AG-006','AGENTS.md')
pair('CC-AG-023',{'.claude/agents/reviewer.md':agent},{'.claude/agents/reviewer.md':agent,'.claude/agents/team/reviewer.md':agent})
example('CC-MEM-018','CLAUDE.md',{'AGENTS.md':text})
example('CC-MEM-019','CLAUDE.md',{'Design Docs/api-conventions.md':text})
pair('CC-MEM-002',{'CLAUDE.md':'@docs/style.md','docs/style.md':text},{'CLAUDE.md':'@CLAUDE.md'})
chain={'CLAUDE.md':'@level1.md',**{'level%d.md'%i:'@level%d.md'%(i+1) for i in range(1,6)},'level6.md':text}
pair('CC-MEM-003',{'CLAUDE.md':'@level1.md','level1.md':text},chain)
for key in ('XP-004','XP-005'):
    def split(s):
        a,b=s.split('# AGENTS.md',1)
        return {'CLAUDE.md':a,'AGENTS.md':'# AGENTS.md'+b}
    pair(key,split(idx[key]['good_example']),split(idx[key]['bad_example']))
for key,ref in [('REF-001','@docs/style.md'),('REF-002','[Style](docs/style.md)')]:
    pair(key,{'CLAUDE.md':ref,'docs/style.md':text},{'CLAUDE.md':ref})
manifest={'.claude-plugin/plugin.json':'{"name":"demo","version":"1.0.0","description":"Example"}'}
pair('CC-PL-024',{**manifest,'scripts/lint.sh':'# fixture'},{**manifest,'bin/lint':'# fixture'})
example('CC-PL-021','settings.json',manifest)
example('CC-PL-011','.lsp.json',manifest)
pair('AS-025',{'.claude/skills/review/SKILL.md':skill('review'),'.agents/skills/review/SKILL.md':skill('review')},{'.claude/skills/review/SKILL.md':skill('review'),'.agents/skills/review/SKILL.md':skill('review')+'Different review.\n'})
for key,path in [('AS-022','scripts/ask.sh'),('AS-024','scripts/run.sh')]:
    example(key,'skills/demo/'+path,{'skills/demo/SKILL.md':skill('demo')+path})
pair('AS-023',{'skills/demo/SKILL.md':skill('demo')+'Run scripts/extract.py','skills/demo/scripts/extract.py':'# fixture'},{'skills/demo/SKILL.md':skill('demo'),'skills/demo/scripts/extract.py':'# fixture'})
pair('AS-012',{'skills/demo/SKILL.md':skill('demo')},{'skills/demo/SKILL.md':skill('demo')+'Check project documentation.\n'*510})
pair('AS-021',{'skills/demo/SKILL.md':skill('demo')},{'skills/demo/SKILL.md':skill('demo')+'Review the documentation. '*1200})
pair('OC-DEP-008',{'.opencode/agents/review.md':agent},{'.opencode/agent/review.md':agent})
pair('OC-SK-002',{'.opencode/skills/release/SKILL.md':skill('release')},{'.opencode/skills/release/SKILL.md':skill('release'),'.claude/skills/release/SKILL.md':skill('release')})
pair('OC-TOOL-001',{'.opencode/tools/database.ts':'export default {}'},{'.opencode/tools/bash.ts':'export default {}'})
power={'.kiro/powers/demo/plugin.json':'{"$schema":"https://agent-plugins.org/schemas/1.0.0/plugin.schema.json","name":"demo"}'}
for key,path in [('KR-PW-017','POWER.md'),('KR-PW-018','steering/setup.md')]:
    pair(key,{**power,'.kiro/powers/demo/skills/setup/SKILL.md':skill('setup')},{**power,'.kiro/powers/demo/'+path:text})
pair('KR-RV-007',{'REVIEW_RULES.yaml':'custom-rules: []'},{'packages/api/REVIEW_RULES.yaml':'custom-rules: []'})
pair('KR-RV-001',{'REVIEW.md':text},{'REVIEW.md':'abc\n'*35000})
def run(key):
    def call(tree):
        with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
            for name,body in tree.items():
                p=Path(tmp)/name
                p.parent.mkdir(parents=True,exist_ok=True)
                p.write_text(body)
            (Path(tmp)/'.agnix.toml').write_text('severity = "Info"\n')
            if '--ours' in sys.argv:cmd,field=[base/'frc','--json','--apple-git'],'id'
            else:cmd,field=[base/'agnix','--format','json','.'],'rule'
            proc=subprocess.run([base/'isolated',*cmd],cwd=tmp,capture_output=True,timeout=12)
            if proc.returncode not in (0,1):raise ValueError((key,proc.returncode))
            return {d[field] for d in json.loads(proc.stdout)['diagnostics']}
    good,bad=map(call,cases[key])
    return [key,' '.join(sorted(bad-good)),' '.join(sorted(good-bad))]
if __name__=='__main__':
    with open('tree-ours.csv' if '--ours' in sys.argv else 'tree-peer.csv','w') as f,concurrent.futures.ThreadPoolExecutor(3) as pool:
        out=csv.writer(f)
        out.writerow(['id','delta','reverse'])
        out.writerows(pool.map(run,cases))
