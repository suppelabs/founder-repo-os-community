from witness import *
ws=json.load(open('witness.json'))
def probe(k):
 g=src[k]
 names=sorted({p for i,p,l in ws if i==k})
 p=Path(names[0])
 roots=[f for f in p.parents if not any(i.startswith('.') for i in f.parts)]
 for parent in roots:
  with tempfile.TemporaryDirectory(dir=base/'tmp') as tmp:
   dest=copy(str(Path(g)/parent),tmp)
   a=[r for r in scan(dest) if r['rule']==k]
   if a:
    return [k,g,str(parent),[r['file'] for r in a],sorted({d['id'] for d in scan(dest,'frc')})]
 raise ValueError(k)
if __name__=='__main__':
 with cf.ThreadPoolExecutor(4) as pool:json.dump(list(pool.map(probe,sorted(src))),open('roots.json','w'))
