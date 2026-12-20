from bench import *
import re
def compare(s):
 rows=[]
 for k in ['frc','rulesync','ruler']:
  paths=[{'frc':'.cursor/rules/guardrails.mdc','rulesync':'.cursor/rules/root.mdc','ruler':'AGENTS.md'}[k],'.github/copilot-instructions.md']
  if k=='ruler':paths=['AGENTS.md']
  originals={f:s['body'].encode() for f in paths}
  with tempfile.TemporaryDirectory(dir=root/'tmp') as tmp:
   d=Path(tmp)
   for f,b in originals.items():
    (d/f).parent.mkdir(parents=True,exist_ok=True);(d/f).write_bytes(b)
   def seed(ver):
    marker='Review changes before merging. LAB-MARK-'+ver
    for p,body in [('.ruler/AGENTS.md',marker),('.rulesync/rules/root.md','---\nroot: true\ntargets: ["*"]\n---\n'+marker),('AI_AGENT_RULES.md','<!-- frc:share -->\n'+marker+'\n<!-- /frc:share -->')]:
     (d/p).parent.mkdir(parents=True,exist_ok=True);(d/p).write_text(body+'\n')
   receipts=[]
   def apply():
    if k=='frc':
     args=['node',root/'package/bin/check.js','--sync','--tools=cursor,copilot']
     p=run(d,args)
     if b'No changes needed.' in p.stdout:return True
     m=re.search(r'--confirm=[a-f0-9]{64}',p.stdout.decode())
     if not m:return False
     args.append(m[0])
    elif k=='rulesync':args=[extra/'rulesync','generate','--targets','cursor,copilot','--features','rules']
    else:args=[bins/'ruler','apply','--agents','cursor,copilot','--no-mcp','--no-gitignore']
    proc=run(d,args)
    if k=='frc':
     receipts.extend(re.findall(r'--restore=[a-f0-9-]+',proc.stdout.decode()))
    return proc.returncode==0
   def read():return {f:(d/f).read_bytes() if (d/f).exists() else b'' for f in paths}
   def kept(state):return all(v in state[f] for f,v in originals.items())
   seed('A');ok=apply();one=read();repeat=apply();two=read()
   seed('B');update=apply();three=read()
   for f in paths:
    with (d/f).open('ab') as h:h.write(b'\nMy own instructions LAB-LOCAL.\n')
   before=read()
   seed('C');last=apply();four=read()
   if k=='frc':
    assert len(receipts)==3
    args=['node',root/'package/bin/check.js',receipts[-1]]
    preview=run(d,args)
    assert preview.returncode==0 and read()==four
    token=re.search(r'--confirm=[a-f0-9]{64}',preview.stdout.decode())[0]
    assert run(d,[*args,token]).returncode==0 and read()==before
   rows.append(dict(project=s['name'],tool=k,first=ok and all(b.count(b'LAB-MARK-A')==1 for b in one.values()),preserved=kept(one),stable=repeat and one==two,update=update and all(b.count(b'LAB-MARK-B')==1 and b'LAB-MARK-A' not in b for b in three.values()),originalAfterUpdate=kept(three),localAfterUpdate=last and all(b'LAB-LOCAL' in b and b.count(b'LAB-MARK-C')==1 for b in four.values()),backup=bool(receipts) or any('.bak' in p.name for p in d.rglob('*'))))
 return rows
projects=[dict(name=str(i),body=b) for i,b in enumerate(['# Custom\n','Local edits without newline','Review API changes.\r\n','# Übersicht\nVerify tests.\n','- Keep local notes.\n\n','## Scope\n\nUse feature branches.\n'])]
with cf.ThreadPoolExecutor(2) as pool:
 rows=sum(pool.map(compare,projects),[])
 Path('sync.json').write_text(json.dumps(rows,indent=1))
 for k in ['frc','rulesync','ruler']:print(k,{field:sum(r[field] for r in rows if r['tool']==k) for field in list(rows[0])[2:]})
