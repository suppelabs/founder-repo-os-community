import json,tempfile,hashlib,subprocess as sp,sys,concurrent.futures as cf
from pathlib import Path
base=Path.cwd()
def run(pair):
 name,h=pair;raw=Path('hold',h).read_bytes()
 assert hashlib.sha256(raw).hexdigest()==h
 data=json.loads(raw);scripts=data['scripts']
 key='audit-local-'+h[:7]
 assert key not in scripts
 results=[]
 with tempfile.TemporaryDirectory(dir='tmp') as tmp:
  d=Path(tmp);sp.run(['git','init','-q',d],check=True)
  (d/'AGENTS.md').write_text('# Validation\nRun '+chr(96)+'npm run '+key+chr(96)+' before submitting changes.\n')
  for case in range(4):
   data['scripts']={**scripts}
   if case!=0:data['scripts'][key]='node checks/'+key+'.js'
   if case==2:data['scripts'][key]='exit 1'
   if case==3:
    (d/'checks').mkdir();(d/('checks/'+key+'.js')).write_text('require("node:assert").ok(true);')
   (d/'package.json').write_text(json.dumps(data))
   r=sp.run([base/'isolated',base/sys.argv[1],'--apple-git','--json'],cwd=d,capture_output=True,timeout=12,check=True)
   results.append(next(x['status'] for x in json.loads(r.stdout)['audit'] if x['id']=='agent-commands'))
 return [name,results]
with cf.ThreadPoolExecutor(3) as pool:out=list(pool.map(run,json.load(open('freeze.json'))))
Path(sys.argv[1]+'.blind.json').write_text(json.dumps(out))
print(len(out),[sum(row[i]=='fail' for _,row in out) for i in range(4)],sum(s=='skipped' for _,row in out for s in row))
