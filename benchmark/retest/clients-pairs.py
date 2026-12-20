"""Authored candidates for catalog entries without paired examples.
Each control is scoped to the target property, not a fully certified file.
"""
from catalog import base,rules,csv,subprocess,tempfile,Path,json,concurrent
import sys
cases={}
def pair(key,path,control,change,other=None):
    assert key not in cases
    def fixture(name,obj):
        return {name:obj if isinstance(obj,str) else json.dumps(obj)}
    cases[key]=(fixture(path,control),fixture(other or path,change))
def md(header):return '---\n'+header+'\n---\nReview the documentation.\n'
def server(body):return {'mcpServers':{'demo':body}}
def provider(body):return {'providers':{'demo':body}}
url='https://example.org/mcp'
pi='.pi/agent/'
pair('PI-CFG-001','.pi/settings.json',{},'{')
pair('PI-CFG-002','.pi/settings.json',{'defaultThinkingLevel':'low'},{'defaultThinkingLevel':'maximal'})
pair('PI-CFG-003',pi+'keybindings.json',{}, {},'.pi/keybindings.json')
def models(m):return provider({'baseUrl':url,'api':'openai-completions','models':[m]})
pair('PI-MDL-001',pi+'models.json',models({'id':'demo','name':'Demo'}),models({}))
pair('PI-MDL-002',pi+'models.json',models({'id':'demo'}),provider({}))
pair('PI-KB-001',pi+'keybindings.json',{}, {'editor.cursorUp':42})
m='.pi/mcp.json'
pair('PI-MCP-001',m,server({'command':'example'}),{'mcpServers':[]})
pair('PI-MCP-002',m,server({'command':'example'}),server({'command':42}))
pair('PI-MCP-003',m,server({'url':url}),server({'url':url,'providerAuth':42}))
pair('PI-MCP-004',m,server({'command':'demo'}),{'mcpServers':{k:{'command':k} for k in ['a-b','a_b']}})
pair('PI-MCP-005',m,server({'url':url}),server({'url':url,'oauth':42}))
pair('PI-PKG-001','package.json',{'pi':{'skills':['./skills']}},{'pi':{'skills':42}})
pair('PI-PKG-002','package.json',{'pi':{}},{'pi':{},'dependencies':{'@mariozechner/pi-coding-agent':'latest'}})
def theme(v):return {'name':'demo','colors':{'text':v}}
pair('PI-TH-001',pi+'themes/demo.json',theme('#112233'),{'colors':42})
pair('PI-TH-002',pi+'themes/demo.json',theme('#112233'),theme('missing_variable'))
pair('PI-PR-001','.pi/prompts/demo.md',md('description: Demo'),md('description: ['))
pair('PI-PR-002','.pi/prompts/demo.md',md('description: Demo'),md('description: 123'))
a='.gemini/antigravity-cli/'
for n,good,bad in [(1,{},'{'),(2,{},{'model':42}),(4,{},{'permissions':{'allow':['Shell(*)']}}),(5,{},{'formatter':'missing'})]:
    pair('AGY-CFG-%03d'%n,a+'settings.json',good,bad)
pair('AGY-CFG-003',a+'settings.json',{}, {},'.agents/settings.json')
pair('AGY-KB-001',a+'keybindings.json',{}, {'unknown':42})
pair('AGY-MCP-001','.agents/mcp_config.json',server({'command':'example'}),server({'command':42}))
pair('AGY-MCP-002','.agents/mcp_config.json',server({'command':'example'}),server({'url':url}))
for n,bad in [(1,{'name':42}),(2,{'name':'demo','unknown':True})]:
    pair('AGY-PL-%03d'%n,'.antigravity-plugin/plugin.json',{'name':'demo'},bad)
pair('AGY-HK-001','.agents/hooks.json',{'hooks':{}},{'hooks':42})
pair('AGY-HK-002','.agents/hooks.json',{'hooks':{}},{'hooks':{'Unknown':[]}})
rule='.agents/rules/demo.md'
pair('AGY-RL-001',rule,md('trigger: always_on'),md('trigger: never_on'))
pair('AGY-RL-002',rule,md('trigger: always_on'),md('trigger: glob'))
pair('AGY-RL-003',rule,md('trigger: always_on'),md('trigger: always_on')+'word '*5200)
pair('AGY-RL-004','.agents/rules/rules.json',{},'{')
for prefix,folder in [('AGY','.agents'),('GRK','.grok')]:
    p=folder+'/agents/demo.md'
    good=md('name: demo\ndescription: Check documentation')
    pair(prefix+'-AG-001',p,good,md('name: ['))
    pair(prefix+'-AG-002',p,good,md('name: demo'))
g='.grok/config.toml'
for key,bad in [('CFG-001','model = ['),('CFG-002','model = "demo"'),('CFG-003','model = 42'),('CFG-004','approval_policy = "never"'),('CFG-005','[locks]\nmodel = true'),('CFG-006','version = "broken"'),('SBX-001','[sandbox.profiles.read-only]\nnetwork = true'),('SBX-002','[sandbox.profiles.demo]\nnetwork = 42'),('MCP-001','[mcp_servers.docs]\ncommand = 42'),('HK-001','[hooks]\nPreToolUse = 42'),('HK-002','[hooks]\nUnknown = []'),('HK-003','[[hooks.PreToolUse]]\nmatcher = "["\nhooks = []')]:
    pair('GRK-'+key,g,'# no overrides',bad)
p='.grok-plugin/plugin.json'
pair('GRK-PL-001',p,{'name':'demo'},{'name':42})
pair('GRK-PL-002',p,{'name':'demo','skills':'./skills'},{'name':'demo','skills':'../outside'})
pair('GRK-AG-003','.grok/agents/demo.md',good,md('name: demo\ndescription: Review\nrole: invalid'))
pair('GRK-AG-004','.grok-plugin/agents/demo.md',good,md('name: demo\ndescription: Review\nmodel: demo'))
for n,k in [(1,'allowed-tools: Bash'),(2,'disable-model-invocation: "true"')]:
    pair('GRK-SK-%03d'%n,'.grok/skills/demo/SKILL.md',good,md('name: demo\ndescription: Review\n'+k))
assert len(cases)==55 and set(cases)=={r['id'] for r in rules if not all(isinstance(r.get(k),str) for k in ('good_example','bad_example'))}
def run(key):
    def call(tree):
        with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
            for name,body in tree.items():
                p=Path(tmp)/name
                p.parent.mkdir(parents=True,exist_ok=True)
                p.write_text(body)
            (Path(tmp)/'.agnix.toml').write_text('severity = "Info"\n')
            if '--ours' in sys.argv:cmd,field=[base/'frc','--json','--apple-git'],'id'
            else:cmd,field=[base/'agnix','--format','json','.'],'rule'
            proc=subprocess.run([base/'isolated',*cmd],cwd=tmp,capture_output=True,timeout=12)
            if proc.returncode not in (0,1):raise ValueError((key,proc.returncode))
            return {d[field] for d in json.loads(proc.stdout)['diagnostics']}
    good,bad=map(call,cases[key])
    return [key,' '.join(sorted(bad-good)),' '.join(sorted(good-bad))]
if __name__=='__main__':
    with open('clients-ours.csv' if '--ours' in sys.argv else 'clients-peer.csv','w') as f,concurrent.futures.ThreadPoolExecutor(3) as pool:
        out=csv.writer(f)
        out.writerow(['id','delta','reverse'])
        out.writerows(pool.map(run,cases))
