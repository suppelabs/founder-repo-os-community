"""Measure both tools on configuration pairs. Store IDs only."""
from catalog import base,rules,csv,subprocess,tempfile,Path,json,concurrent
assert __debug__
index={r['id']:r for r in rules}
def run(case):
    key,name,good,bad,expected=case
    with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
        f=Path(tmp)/name
        f.parent.mkdir(parents=True,exist_ok=True)
        def scan(text):
            f.write_text(text)
            def call(*args):
                p=subprocess.run([base/'isolated',*args],cwd=tmp,capture_output=True,timeout=12)
                if p.returncode not in (0,1):raise ValueError((key,p.returncode))
                return json.loads(p.stdout)['diagnostics']
            a=call(base/'agnix','--format','json',name if key in index else '.')
            b=call(base/'frc','--json','--apple-git')
            return {d['rule'] for d in a},{d['id'] for d in b}
        ga,gf=scan(good)
        ba,bf=scan(bad)
        return [key,name,','.join(sorted(ba-ga)),','.join(sorted(bf-gf)),expected,expected in bf-gf,expected in gf,','.join(sorted(gf-bf))]
def save(filename,cases):
    with open(filename,'w') as f,concurrent.futures.ThreadPoolExecutor(3) as pool:
        out=csv.writer(f)
        out.writerow(['id','path','peer_delta','scanner_delta','expected','detected','on_control','other_control_only'])
        rows=list(pool.map(run,cases))
        out.writerows(rows)
        print(filename,len(rows),sum(bool(r[2]) for r in rows),sum(r[5] for r in rows),sum(r[6] for r in rows),flush=True)
mapping=json.load(open('extra-map.json'))
cases=[]
for r in csv.DictReader(open('recheck.csv')):
    if not r['trigger_path']:continue
    k=r['id']
    cases.append((k,r['trigger_path'],index[k]['good_example'],index[k]['bad_example'],mapping[k]))
assert len(cases)==66
save('extended.csv',cases)
cases=[]
for r in json.load(open('compiler.json')):
    def source(slot):return json.dumps({'compilerOptions':{r['key']:r[slot]}})
    cases.append((r['key'],'tsconfig.json',source('good'),source('bad'),'ts-option-'+r['key']))
assert len(cases)==109
save('compiler.csv',cases)
