"""Check the frozen 0.66.2 replay outputs without running project code."""
import csv
from pathlib import Path
if not __debug__: raise RuntimeError("Run with assertions enabled")
def load(name,count):
    with Path(name+'.csv').open(encoding='utf-8-sig') as file:
        rows=list(csv.DictReader(file))
    assert len(rows)==len(set(r['id'] for r in rows))==count,name
    return {r['id']:r for r in rows}
base=load('coverage',788)
fixed={k for k,r in base.items() if r['agnix_target']=='triggered'}
same={k for k,r in base.items() if r['review']=='related finding on this example'}
extra=load('extended',66)
for key,r in extra.items():
    assert key in r['peer_delta'].split(',') and r['detected']=='True' and r['on_control']=='False',key
info=load('info',309)
assert all(int(r['path_attempts'])>0 and int(r['failed_attempts'])==0 for r in info.values())
context=load('context',29)
new={k for k,r in info.items() if r['trigger_path']}
assert new|{'CDX-CFG-035','CC-MP-002','CC-PL-018','CC-PL-026'}==set(context)
assert len(fixed)==358 and len(same)==355 and len(new)==25
assert len(fixed|new|set(extra))==449
assert set(info)|set(extra)=={k for k,r in base.items() if r['review']=='unconfirmed'}
advice={'CC-MP-002':'market-origin','CC-PL-018':'plugin-publish-name','CC-PL-026':'plugin-publish-details'}
assert fixed-same==set(advice)
expected={'COP-017': 'copilot-hook-entry',
          'COP-031': 'copilot-hook-transport',
          'COP-036': 'copilot-hook-platform',
          'COP-037': 'copilot-hook-literal',
          'CUR-016': 'cursor-env-type',
          'CUR-024': 'cursor-server-transport',
          'CUR-031': 'cursor-env-literal',
          'CUR-037': 'cursor-env-daemon',
          'GM-005': 'gemini-extension-required',
          'GM-028': 'gemini-extension-case',
          'GM-022': 'gemini-extension-sensitive',
          'GM-023': 'gemini-extension-argv',
          'KR-SET-001': 'kiro-cli-boolean',
          'KR-SET-002': 'kiro-cli-percent',
          'KR-SET-003': 'kiro-cli-tokens',
          'KR-SET-004': 'kiro-cli-json',
          'KR-SET-005': 'kiro-cli-spelling',
          'KR-SET-006': 'kiro-cli-section',
          'KR-SET-007': 'kiro-cli-nested',
          'KR-SET-008': 'kiro-cli-boolean',
          'KR-SET-009': 'kiro-cli-mode',
          'KR-SET-010': 'kiro-cli-duplicate',
          'KR-SET-011': 'kiro-cli-global',
          'KR-SET-012': 'kiro-cli-classic',
          'KR-SET-013': 'kiro-cli-percent'}
for key,r in context.items():
    assert r['peer']=='True' and not r['control_only'],key
    if key in advice:
        assert advice[key] in r['publication'].split(',')
    else:
        assert r['diagnostics'] and not r['publication'],key
        if key in new:
            assert r['path']==info[key]['trigger_path']
            assert r['diagnostics']==expected[key],key
print('449 distinct peer triggers, 446 related diagnostics, 3 publication tips')
print('284 unresolved contexts, 55 without example pairs')
