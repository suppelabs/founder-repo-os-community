"""Build the offline comparison directory from a trusted checkout on macOS."""
import json,shutil,subprocess,sys,tempfile
from pathlib import Path
src=Path(__file__).resolve().parents[2]
tools=Path(sys.argv[1]).resolve()
prior=Path(sys.argv[2]).resolve()
expected={'tools/node_modules/check-ai':'0.1.6','extra/node_modules/@agentlinthq/cli':'2.3.0',
          'tools/node_modules/@intellectronica/ruler':'0.3.46','extra/node_modules/rulesync':'52.0.0'}
for package,version in expected.items():
 if json.loads((tools/package/'package.json').read_text())['version']!=version:raise ValueError(package)
work=Path(tempfile.mkdtemp(prefix='frc-field-',dir='/private/tmp'))
(work/'tmp').mkdir()
for name in ['tools','extra']:shutil.copytree(tools/name,work/name,symlinks=True)
for path in ['bin','package/bin']:shutil.copytree(src/'bin',work/path)
for path in ['benchmark/projects.json','benchmark/isolated','benchmark/bench.py',
             'native/parity.py','native/cold.py','native/driver.js','native/results.py']:
 shutil.copy2(src/path,work)
for path in (src/'benchmark/retest').glob('*.py'):
 if path.name!='prepare.py':shutil.copy2(path,work)
for name in ['paired.py','challenge.py']:
 code=(src/'benchmark'/name).read_text()
 assert code.startswith('from bench import *\n')
 (work/name).write_text(code.replace('from bench import *\n',"from bench import *\ncommands['frc']=[root/'frc','--apple-git','--json']\n",1))
shutil.copy2(prior,work/'prior')
subprocess.run(['sh','native/build.sh',work/'frc'],cwd=src,check=True)
version=subprocess.check_output([work/'isolated',work/'tools/agnix','--version'],cwd=work,text=True)
if version.strip()!='agnix 0.66.2':raise ValueError('agnix version')
print(work)
