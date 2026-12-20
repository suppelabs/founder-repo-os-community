"""Read-only comparison on isolated copies, including repeated scans with a known file change."""
from bench import *
def verify(name):
 src=Path(sys.argv[1])/'data'/name
 meta=json.load(open(src/'meta.json'))
 assert hashlib.sha256((src/'src.tgz').read_bytes()).hexdigest()==meta['archive']
 with tempfile.TemporaryDirectory(dir=root/'tmp') as tmp:
  d=Path(tmp)/'copy'
  sp.run(['cp','-cR',src/'repo',d],check=True)
  init(d)
  def inventory():
   return {str(p.relative_to(d)):hashlib.sha256(p.read_bytes()).digest() for p in d.rglob('*') if not p.is_symlink() and p.is_file() and '.git' not in p.parts}
  before=inventory()
  a=scan(d,'frc')['result']
  b=scan(d,'frc')['result']
  assert a==b and inventory()==before
  names=['.editorconfig','llms.txt','.mcp.json','mcp.json','.cursor/mcp.json','.vscode/mcp.json','.windsurf/mcp.json']
  for f in names:assert ((d/f).is_file())==(f in a['inventory'])
  # Pair identical projects with one controlled setting change.
  assert not (d/'.mcp.json').exists()
  for invalid in [False,True]:
   (d/'.mcp.json').write_text(json.dumps({'mcpServers':{'fixture':{'command':'placeholder','args':[123 if invalid else '123']}}}))
   r=scan(d,'frc')['result']
   assert any(x['id']=='mcp-args' and x['file']=='.mcp.json' for x in r['diagnostics'])==invalid
  return dict(project=meta['name'],sha=meta['sha'],archive=meta['archive'],files=len(before),stable=True,inventory=len(names),present=sum((d/f).is_file() for f in names[0:2]+names[3:]),mutation=True)
names=['pyca--pyopenssl','google--gofuzz','python--mypy','go-kit--kit','rust-cli--env_logger','rust-lang--futures-rs','tidwall--gjson','sindresorhus--execa','rust-lang--cc-rs','rust-lang--cfg-if']
print(json.dumps([verify(name) for name in names],indent=2))
