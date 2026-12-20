"""Generate offline paired controls. No tested project commands are executed."""
import json, tempfile, subprocess, sys, hashlib
from pathlib import Path
assert __debug__
pairs=[
 ('mcp-type',{'type':'bogus'},{'type':'stdio'}),
 ('mcp-disabled',{'disabled':'false'},{'disabled':False}),
 ('mcp-approval-all',{'autoApprove':['*']},{'autoApprove':[]}),
 ('mcp-approval-format',{'autoApprove':True},{'autoApprove':[]}),
 ('mcp-approval',{'autoApprove':['read']},{'autoApprove':[]}),
 ('mcp-trust',{'trust':True},{'trust':False}),
 ('mcp-local-headers',{'headers':{}},{}),
 ('mcp-remote-args',{'url':'https://example.org','args':[]},{'url':'https://example.org'}),
 ('mcp-shell',{'command':'sh','args':['-c','example']},{'command':'sh','args':['example']}),
 ('mcp-floating',{'command':'npx','args':['demo@latest']},{'command':'npx','args':['demo@1.2.3']}),
 ('mcp-privileged',{'command':'docker','args':['--privileged']},{'command':'docker','args':['--read-only']}),
 ('mcp-socket',{'command':'docker','args':['/var/run/docker.sock']},{'command':'docker','args':['app']}),
 ('mcp-mount',{'command':'docker','args':['/:/host']},{'command':'docker','args':['/work:/host']}),
 ('claude-servers',{'enableAllProjectMcpServers':True},{}),
 ('claude-allow',{'permissions':{'allow':True}},{}),
 ('claude-broad',{'permissions':{'allow':['Bash(*)']}},{'permissions':{'allow':['Read']}}),
 ('claude-bypass',{'permissions':{'defaultMode':'bypassPermissions'}},{}),
 ('claude-overlap',{'permissions':{'ask':['Read'],'allow':['Read']}},{'permissions':{'ask':['Read']}})
]
def corpus():
 for rule,bad,good in pairs:
  for flag,config in [(False,good),(True,bad)]:
   if rule.startswith('claude'):
    yield rule,flag,'.claude/settings.json',config
   else:
    for name,key in [('.mcp.json','mcpServers'),('.vscode/mcp.json','servers')]:
     base={} if 'url' in config else {'command':'example'}
     yield rule,flag,name,{key:{'hidden-example':dict(base,**config)}}
def main():
 rows=[]
 exe=[str(Path(s).resolve(strict=True)) for s in sys.argv[1:]]
 assert exe
 cases=list(corpus())
 seal=hashlib.sha256(json.dumps(cases,sort_keys=True).encode()).hexdigest()
 for rule,flag,name,config in cases:
  with tempfile.TemporaryDirectory() as d:
   f=Path(d)/name
   f.parent.mkdir(exist_ok=True)
   f.write_text(json.dumps(config))
   reports=[]
   for cmd in exe:
    raw=subprocess.check_output([cmd,d,'--json'],timeout=12)
    assert b'hidden-example' not in raw
    report=json.loads(raw)
    ids=[x['id'] for x in report['diagnostics'] if x['id'].startswith(('mcp-','claude-'))]
    assert ids==([rule] if flag else []),(rule,flag,ids)
    reports.append(report)
   assert reports.count(reports[0])==len(reports)
   rows.append([rule,flag,name])
 print(json.dumps(dict(seal=seal,cases=rows)))
if __name__=='__main__':main()
