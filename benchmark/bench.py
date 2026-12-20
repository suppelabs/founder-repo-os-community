from pathlib import Path
import tempfile,subprocess as sp,os,sys,json,time,concurrent.futures as cf,hashlib
root=Path.cwd()
bins=root/'tools/node_modules/.bin'
extra=root/'extra/node_modules/.bin'
commands={'frc':['node',root/'package/bin/check.js','--json'],'agentlint':[extra/'agentlint','--json','--no-html'],'check':[bins/'check-ai','--json'],'agnix':[root/'tools/agnix','--format','json','.']}

def run(d,args):
 return sp.run([root/'isolated',*args],cwd=d,capture_output=True,timeout=35)
def scan(d,k):
 start=time.monotonic()
 p=run(d,commands[k]);elapsed=round(1000*(time.monotonic()-start))
 try:
  r=json.loads(p.stdout)
  assert {'frc':'audit','agentlint':'results','check':'findings','agnix':'diagnostics'}[k] in r
  r.pop('root',None)
  return dict(ms=elapsed,rc=p.returncode,result=r)
 except Exception:raise ValueError((k,p.returncode,p.stderr[:150],p.stdout[:70]))
def init(d):
 sp.run(['git','init','-q'],cwd=d,check=True)
