"""Pairwise deltas for additional contexts. Keep distribution tips separate."""
from catalog import base,rules,csv,subprocess,tempfile,Path,json
assert __debug__
index={r['id']:r for r in rules}
cases={r['id']:r['trigger_path'] for r in csv.DictReader(open('info.csv')) if r['trigger_path']}
assert len(cases)==25
cases.update({r['id']:r['test_path'] for r in csv.DictReader(open('before.csv',encoding='utf-8-sig')) if r['id'] in ('CC-PL-018','CC-PL-026','CC-MP-002','CDX-CFG-035')})
assert len(cases)==29
with open('context.csv','w') as f:
 out=csv.writer(f)
 out.writerow(['id','path','peer','diagnostics','publication','control_only'])
 for key,name in cases.items():
  with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
   path=Path(tmp)/name
   path.parent.mkdir(parents=True,exist_ok=True)
   (Path(tmp)/'.agnix.toml').write_text('severity = "Info"\n')
   def scan(part):
    path.write_text(index[key][part+'_example'])
    def call(*args):
     p=subprocess.run([base/'isolated',*args],cwd=tmp,capture_output=True,timeout=12)
     assert p.returncode in (0,1)
     return json.loads(p.stdout)
    a=call(base/'agnix','--format','json',name)
    b=call(base/'frc','--json','--apple-git')
    return {d['rule'] for d in a['diagnostics']},{d['id'] for d in b['diagnostics']},{d['id'] for d in b.get('publicationAdvice',[])}
   ga,gf,gp=scan('good')
   ba,bf,bp=scan('bad')
   out.writerow([key,name,key in ba-ga,*[','.join(sorted(s)) for s in (bf-gf,bp-gp,gf-bf)]])
