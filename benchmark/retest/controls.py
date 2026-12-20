from witness import *
import re,sys
# Replace a configuration with a minimal control, or remove a presence-only feature.
def control(k,d,names):
 def put(p,v):
  f=d/p
  assert f.resolve().is_relative_to(d.resolve())
  f.parent.mkdir(parents=True,exist_ok=True)
  f.write_text(v)
 # Preserve other findings in shared configurations.
 replacements={
 'AMP-002':('severity-default: urgent','severity-default: high'),
 'AMP-003':('[broken','valid'),
 'AS-024':('npx release-it','npx release-it@17.0.0'),
 'AS-026':('See references/ for details.','Read references/checklist.md before tagging.'),
 'XP-SK-004':('scripts\\tag.py','scripts/tag.py'),
 'CC-HK-010':('"timeout": 120','"timeout": 1'),
 'CC-OS-007':('"explanatory"','"Explanatory"'),
 'CDX-CFG-032':('model_provider = "azure"',''),
 'CDX-REQ-002':('decision = "allow"','decision = "prompt"'),
 'CDX-REQ-003':('python3 ./policy.py','/enterprise/hooks/policy.py'),
 'CDX-REQ-004':('allowed_domains = ["api.openai.com"]',''),
 'CLN-006':('description: Ship the build','name: ship'),
 'CUR-022':('./hooks/format.sh','.cursor/hooks/format.sh'),
 'CUR-027':('"github"','"github:lookup"'),
 'CUR-030':('My_Plugin','my-plugin'),
 'CUR-040':('../shared-mcp.json','./mcp.json'),
 'GM-006':('[unclosed','docs/**'),
 'KR-WF-002':('onMaxIterations: pause','maxIterations: 4\n    onMaxIterations: pause'),
 'KR-WF-006':('stopWhen: done','stopCondition: {fileCheck: {path: status.json, jsonPath: done, value: true}}'),
 'OC-PM-005':('"action": "bash"','"action": "shell"'),
 'OC-PM-007':('"git status"','"git status *"'),
 'OC-CFG-022':('"update": "auto",',''),
 }
 if k=='CDX-AG-005':put('services/payments/README.md','# Payments');return 'dependency'
 if k=='KIRO-009':put('docs/missing.md','# Guide');return 'dependency'
 if k=='CC-SET-041':
  c=json.loads((d/names[0]).read_text());del c['allowedAdminConsoleOrgUUIDs'];put(names[0],json.dumps(c));return 'field'
 if k=='CDX-CFG-036':
  put(names[0],re.sub(r'^http_headers_helper.*$','',(d/names[0]).read_text(),flags=re.M));return 'field'
 if k=='OC-CFG-020':
  put(names[0],re.sub(r'^ *"s[6-9]":.*$','',(d/names[0]).read_text(),flags=re.M));return 'count'
 if k in replacements:
  for f in set(names):
   s=(d/f).read_text();a,b=replacements[k];assert a in s,k;put(f,s.replace(a,b))
  return 'edit'
 if k in ('CC-HK-021','CUR-032','COP-019','COP-020','COP-039','AMP-008','KR-AG-006','KR-WF-008','MCP-028','MCP-029','MCP-031','MCP-033','KR-MCP-013','CC-MCP-003'):
  for f in set(names):
   c=json.loads((d/f).read_text())
   if k=='AMP-008':
    for server in c.values():server['includeTools']=['lookup']
   if k=='CC-HK-021':
    for groups in c['hooks'].values():
     for group in groups:
      for h in group.get('hooks',[]):h.pop('if',None)
   if k=='CUR-032':
    for h in c['hooks']['beforeMCPExecution']:h['failClosed']=True
   if k=='COP-019':c['name']='demo'
   if k=='COP-020':c['keywords']=['react']
   if k=='COP-039':c.pop('skills')
   if k=='KR-AG-006':c.pop('toolsSettings')
   if k=='KR-WF-008':c['steps'][0]['config']['pollIntervalSec']=60;c['steps'][0]['config'].pop('args')
   if k=='KR-MCP-013':c.pop('inputs')
   for server in c.get('mcpServers',{}).values():
    if k=='MCP-028':server.pop('headers',None)
    if k=='MCP-029':server['args']=['./docs']
   for tool in c.get('tools',[c]):
    if k=='CC-MCP-003':tool['description']='Search the docs.'
    if k=='MCP-033':tool.setdefault('inputSchema',{})['additionalProperties']=False
    if k=='MCP-031':
     for prop in tool.get('inputSchema',{}).get('properties',{}).values():prop.pop('x-mcp-header',None)
   put(f,json.dumps(c))
  return 'field'
 if k=='CC-SET-039':put(names[0],'{"permissions":{"deny":["Read(./secrets/**)"]}}');return 'policy'
 if k=='CC-AG-021':
  for f in (d/'.claude/agents').glob('*.md'):put(f,'---\nname: '+f.stem+'\ndescription: Check documentation\n---\nReview.')
  return 'budget'
 if k=='CC-SK-025':
  for f in (d/'.claude/skills').glob('*/SKILL.md'):put(f,'---\nname: '+f.parent.name+'\ndescription: Check files\n---\nReview.')
  return 'budget'
 if k=='CUR-035':
  for f in sorted((d/'.cursor/agents').glob('*.md'))[2:]:f.unlink()
  return 'count'
 if k=='KR-PW-004':put(str(Path(names[0]).parent/'mcp.json'),'{"mcpServers":{}}');return 'config'
 if k=='CX-SK-007':
  for f in (d/Path(names[0]).parent).glob('*.md'):
   if f.name!='SKILL.md':f.unlink()
  return 'auxiliary'
 if k=='VER-001':put('.agnix.toml','severity = "Info"\n[tool_versions]\nclaude_code="2.1.0"\n');return 'version'
 if k=='XP-006':
  for f in d.rglob('*.md'):
   if f.name in ['AGENTS.md','GEMINI.md','CLAUDE.md','copilot-instructions.md']:f.unlink()
  return 'presence'
 if k=='AMP-005':(d/Path(names[0]).parent/'mcp.json').unlink();return 'auxiliary'
 if k=='CC-MEM-015':
  for f in d.rglob('*.md'):put(f,'# Project\nRun tests.')
  return 'budget'
 if k=='CDX-PL-017':put('plugin.json','{"name":"demo","$schema":"https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"}');return 'config'
 if k=='KR-PW-014':
  for f in d.glob('.kiro/powers/installed/*/skills/*'):
   if f.is_dir() and not re.fullmatch('[a-z0-9-]+',f.name):f.rename(f.with_name('review-docs'))
  return 'rename'
 if k=='KR-WF-003':(d/names[0]).with_suffix('.json').unlink();return 'auxiliary'
 if k=='KR-AG-030':
  f=d/names[0];o=json.loads(f.read_text());o['description']='Reviews pull requests and provides detailed feedback about project documentation.';put(f,json.dumps(o));return 'description'
 if k=='CC-HK-034':put(names[0],'{"hooks":{}}');return 'config'
 if k=='CC-PL-020':
  for p in set(names):put(p,(d/p).read_text().replace('$CLAUDE_PLUGIN_ROOT','${CLAUDE_PLUGIN_ROOT}'))
  return 'syntax'
 for p in sorted(set(names)):
  f=d/p
  assert f.is_file() and f.resolve().is_relative_to(d.resolve())
  if k in '''CC-SK-027 AMP-SK-002 AMP-SK-003 CC-PL-001 CC-RV-001 CC-SET-038 CDX-DEP-001 CLN-009 CLN-012 CLN-013 COP-025 COP-032 COP-033 CUR-006 GM-020 KIRO-026 KR-HK-030 KR-PM-009 KR-PW-019 KR-RV-007 WS-004 WS-007 WS-009'''.split():f.unlink();mode='presence';continue
  mode='replacement'
  content={'CUR-026':'{}','CUR-027':'{}','AMP-008':'{"docs":{"command":"node","includeTools":["lookup"]}}','AMP-010':'{}','CC-SK-027':'Review documentation.','COP-015':'---\nagent: ask\n---\nReview files.','COP-018':'jobs:\n  copilot-setup-steps:\n    runs-on: ubuntu-latest\n    steps: []','COP-029':'jobs:\n  copilot-setup-steps:\n    runs-on: ubuntu-latest\n    steps: []','KR-MCP-012':'{"$schema":"https://agent-plugins.org/schemas/1.0.0/mcp.schema.json","mcpServers":{}}','KR-HK-031':'{"hooks":[]}','KR-HK-032':'{"hooks":[]}','KR-HK-033':'{"hooks":[]}','CDX-HK-003':'{"hooks":{}}','CC-MEM-021':'# Guidance\nRun the tests.','GM-006':'build/\n','CUR-034':'build/\n','CLN-006':'Run review.','CC-MCP-003':'{"tools":[]}','CX-SK-006':'interface:\n  display_name: Demo','CX-SK-004':'---\nname: release-notes\ndescription: Review notes\n---\nReview.','CDX-AG-006':'# Setup\nRun \x60npm test\x60 in src/.'}.get(k)
  if content is None:
   if f.suffix=='.json':content='{"name":"demo","version":"1.0.0","description":"Example project","mcpServers":{}}'
   elif f.suffix in ('.toml','.yaml','.yml'):content=''
   elif f.suffix=='.py':content='# Review\n'
   else:content='---\nname: review\ndescription: Review files\n---\n# Review\nRun the test suite.'
  put(p,content)
 return mode
def run(row):
 k,g,p,n,_=row
 with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
  d=copy(str(Path(g)/p),tmp)
  assert n and all((d/f).resolve().is_relative_to(d.resolve()) and not Path(f).is_absolute() for f in n)
  def inspect():
   ids={r['rule'] for r in scan(d)}
   return [k in ids,sorted({r['id'] for r in scan(d,'frc')})]
  bad,a=inspect();mode=control(k,d,n);good,b=inspect()
  return [k,mode,bad,good,sorted(set(a)-set(b)),sorted(set(b)-set(a))]
if __name__=='__main__':
 with cf.ThreadPoolExecutor(4) as pool:
  rows=list(pool.map(run,json.load(open('roots.json'))))
 json.dump(rows,open('delta.json','w'))
 print('inconclusive',[k for k,m,a,b,*_ in rows if not a or b])
