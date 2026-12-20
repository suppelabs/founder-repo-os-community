from bench import *
import statistics
rows=[]
for item in json.load(open('projects.json')):
 repo=Path(sys.argv[1])/'data'/item['name'].replace('/','--')/'repo'
 h=hashlib.sha256()
 for p in sorted(repo.rglob('*')):
  if p.is_file():
   assert not p.is_symlink()
   h.update(p.relative_to(repo).as_posix().encode()+b'\0'+hashlib.sha256(p.read_bytes()).digest())
 assert h.hexdigest()==item['tree'],item['name']
 with tempfile.TemporaryDirectory(dir=root/'tmp') as tmp:
  d=Path(tmp)/'copy';sp.run(['cp','-cR',repo,d],check=True);init(d)
  order=list(commands)
  for j in range(3):
   order=order[1:]+order[:1]
   for k in order:rows.append(dict(project=item['name'],tool=k,index=j,ms=scan(d,k)['ms']))
Path('latency.json').write_text(json.dumps(rows,indent=1))
for k in commands:
 v=sorted(r['ms'] for r in rows if r['tool']==k)
 print(k,'median',statistics.median(v),'p95',v[34],'under 300 ms',sum(i<300 for i in v))
