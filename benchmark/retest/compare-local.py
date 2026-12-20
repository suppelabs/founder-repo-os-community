"""Reproduce the paired configuration comparison offline using two installed CLIs."""
import argparse, hashlib, json, os, runpy, subprocess, tempfile
from pathlib import Path
assert __debug__
parser=argparse.ArgumentParser()
parser.add_argument('--frc',required=True,type=Path)
parser.add_argument('--agnix',required=True,type=Path)
args=parser.parse_args()
frc=args.frc.resolve(strict=True)
agnix=args.agnix.resolve(strict=True)
cases=list(runpy.run_path(str(Path(__file__).with_name('config-pairs.py')))['corpus']())
seal=hashlib.sha256(json.dumps(cases,sort_keys=True).encode()).hexdigest()
rows=[]
for rule,flag,name,config in cases:
    with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory() as home:
        f=Path(tmp)/name
        f.parent.mkdir(exist_ok=True)
        f.write_text(json.dumps(config))
        def scan(*cmd):
            env={k:os.environ[k] for k in ('PATH','SystemRoot','TEMP','TMP') if k in os.environ}
            env.update(HOME=home, USERPROFILE=home, CI='true',NO_COLOR='1')
            p=subprocess.run(cmd,cwd=tmp,capture_output=True,timeout=12,env=env)
            if p.returncode not in (0,1):raise RuntimeError('Tool failed')
            return json.loads(p.stdout)
        peer=scan(agnix,'--format','json','.')
        ours=scan(frc,'--json')
        rows.append([rule,name,flag,peer['files_checked'],sorted({x['rule'] for x in peer['diagnostics']}),sorted({x['id'] for x in ours['diagnostics']})])
print(json.dumps(dict(seal=seal,version=peer['version'],rows=rows)))
