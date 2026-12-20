"""Blind manifest validation, using Python instead of scanner rules as the oracle."""
import hashlib, json, subprocess, sys, tempfile
from pathlib import Path
def digest(b):return hashlib.sha256(b).hexdigest()
def corpus():
    previous={k for k,_ in json.loads(Path('frozen.json').read_text())}
    seen=set()
    for folder in ('extra','tools'):
        for file in sorted(Path(folder,'node_modules').rglob('package.json')):
            if file.is_symlink() or file.stat().st_size>500000:continue
            raw=file.read_bytes()
            key=digest(raw)
            if key in previous or key in seen:continue
            try:pkg=json.loads(raw)
            except ValueError:continue
            if not isinstance(pkg,dict) or not pkg.get('name') or pkg['name'] in seen:continue
            seen.update([key,pkg['name']])
            yield key,raw
def oracle(raw):
    try:return isinstance(json.loads(raw),dict)
    except ValueError:return False
def cases():
    rows=[]
    for key,raw in sorted(corpus())[:100]:
        for sample in (raw,raw.rstrip()[:-1]+b',}'):
            rows.append((digest(sample),sample))
    return sorted(rows)
assert __debug__
batch=cases()
labels={k:oracle(raw) for k,raw in batch}
assert len(labels)==len(batch) and 2*sum(labels.values())==len(batch) and len(batch)>=40
seal=Path('labels.sha256')
token=digest(json.dumps(labels,sort_keys=True).encode())
if sys.argv[1]=='freeze':
    with seal.open('x') as out:out.write(token+'\n')
    print(len(labels),'sealed')
else:
    assert seal.read_text().strip()==token
    predictions={}
    for key,raw in batch:
        with tempfile.TemporaryDirectory(dir='tmp') as tmp:
            d=Path(tmp).resolve()
            (d/'package.json').write_bytes(raw)
            report=json.loads(subprocess.check_output(['./isolated','./frc','--apple-git',d,'--json'],timeout=20))
            predictions[key]=next(row['status'] for row in report['audit'] if row['id']=='manifest')
    result=[[key,labels[key],v] for key,v in predictions.items()]
    Path('sealed.json').write_text(json.dumps(result))
    print(len(result),'cases',sum(v==('pass' if b else 'fail') for _,b,v in result),'correct')
    assert all(v==('pass' if b else 'fail') for _,b,v in result)
