"""Measure changed diagnostic IDs on synthetic pairs. Does not judge rule equivalence."""
from pathlib import Path
import tempfile, subprocess, sys, json, runpy
assert __debug__
base=Path(sys.argv[1]).resolve(strict=True)
cases=list(runpy.run_path(str(Path(__file__).with_name('config-pairs.py')))['corpus']())
out=[]
for rule,flag,name,config in cases:
    with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
        f=Path(tmp)/name
        f.parent.mkdir(exist_ok=True)
        f.write_text(json.dumps(config))
        def scan(*args):
            p=subprocess.run([base/'isolated',*args],cwd=tmp,capture_output=True,timeout=10)
            assert p.returncode in (0,1)
            return json.loads(p.stdout)
        peer=scan(base/'tools/agnix','--format','json','.')
        ours=scan(base/'frc','--json')
        out.append([rule,name,flag,peer['files_checked'],sorted({x['rule'] for x in peer['diagnostics']}),sorted({x['id'] for x in ours['diagnostics']})])
print(json.dumps(out))
