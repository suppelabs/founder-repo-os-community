"""Generate labels using git add --dry-run before invoking the scanner."""
import json, tempfile, subprocess as sp, sys, hashlib
from pathlib import Path
assert __debug__
exe=Path(sys.argv[1]).resolve(strict=True)
with tempfile.TemporaryDirectory() as tmp:
    cases=[]
    for rule in ['', '.env', '*.env', '/.env', '.env.*', '!.env', '*\n!.env', '.env\n!.env','**/.env','env/','.env/','[.]env']:
        for tracked in [False, True]:
            folder=Path(tmp)/str(len(cases))
            folder.mkdir()
            def git(*args):
                return sp.run(['git',*args],cwd=folder,capture_output=True,timeout=10)
            git('init','-q').check_returncode()
            (folder/'.env').touch()
            if tracked:git('add','-f','.env').check_returncode()
            (folder/'.gitignore').write_text(rule+'\n')
            result=git('add','--dry-run','--','.env')
            assert result.returncode in (0,1)
            label='tracked' if tracked else ('ignored' if result.returncode else 'unignored')
            cases.append([rule,tracked,label])
    digest=hashlib.sha256(json.dumps(cases).encode()).hexdigest()
    for i,case in enumerate(cases):
        report=json.loads(sp.check_output([exe,Path(tmp)/str(i),'--json'],timeout=15))
        case.append(report['envStatus'])
    print(json.dumps(dict(digest=digest,cases=cases)))
    assert all(c[2]==c[3] for c in cases)
