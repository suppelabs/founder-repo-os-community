"""Explicit allowlist. No source files, command output or user paths in the review bundle."""
from pathlib import Path
import hashlib,json,re,shutil,subprocess,sys
def read(name):return json.loads(Path(name+'.json').read_text())
def save(name,rows):(dest/name).write_text(json.dumps(rows,indent=1)+'\n')
dest=Path(sys.argv[1])
dest.mkdir()
ids={r['name']:n for n,r in enumerate(read('projects'))}
assert len(ids)==12
timings=[]
for mode,filename in [('direct','direct-field'),('wrapper','latency')]:
    for r in read(filename):
        assert r['tool'] in {'frc','prior','agnix','agentlint','check'}
        timings.append([mode,r['tool'],ids[r['project']],int(r['index']),float(r['ms'])])
save('timings.json',timings)
rows=read('sealed')
assert all(re.fullmatch('[a-f0-9]{64}',k) and type(b)==bool and v in {'pass','fail','skipped'} for k,b,v in rows)
save('sealed.json',rows)
assert re.fullmatch('[a-f0-9]{64}',Path('labels.sha256').read_text().strip())
shutil.copyfile('labels.sha256',dest/'labels.sha256')
save('sync.json',[[r['tool'],int(r['project']),r['stable'],r['localAfterUpdate'],r['backup']] for r in read('sync')])
shutil.copyfile('review.py',dest/'review.py')
subprocess.run([sys.executable,dest/'review.py'],check=True)
(dest/'README.md').write_text("""# Founder Repo Check 0.19 local preview
Run python3 review.py to recompute summary metrics offline. This checks arithmetic
and sample integrity only. Independent replication needs the source harness,
original macOS environment, dependencies and project trees. Project indices
follow benchmark/projects.json. Times include a new sandbox per invocation.
Wrapper includes the shell entry point. The 95th percentile uses nearest rank.
Three trials per tree are insufficient to establish broad performance claims.
frc = 0.19 preview, prior = 0.18 preview, agnix 0.66.2, AgentLint 2.3.0,
check-ai 0.1.6. Ruler 0.3.46 and Rulesync 52.0.0 are compared only for sync.
Targets differ. Retaining local edits may not be a goal of generated files.
Manifest cases are package-derived pairs labelled by Python before testing.
The SHA-256 file is an integrity aid, not external proof of chronology.
""")
(dest/'SHA256SUMS').write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in sorted(dest.iterdir())))
