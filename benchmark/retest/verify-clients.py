"""Frozen regression map. One vote per ID, exclude unrelated findings."""
import csv
if not __debug__:raise RuntimeError('Assertions required')
def rows(name):
    with open(name+'.csv',encoding='utf-8-sig') as f:return list(csv.DictReader(f))
mapping={}
def register(prefix,suffixes):
    for i,token in enumerate(suffixes.split(),1):
        if token!='-':mapping[f'{prefix}-{i:03d}']=token
register('PI-CFG','pi-settings-json pi-settings-level pi-key-scope')
register('PI-MDL','pi-model-id pi-model-empty')
register('PI-KB','pi-key-binding')
register('PI-MCP','pi-server-map pi-server-endpoint - pi-server-collision pi-server-oauth')
register('PI-PKG','pi-package-paths pi-package-host')
register('PI-TH','- pi-theme-reference')
register('PI-PR','pi-prompt-header pi-prompt-description')
register('AGY-CFG','agy-settings-json agy-settings-model - agy-settings-resource')
register('AGY-KB','agy-key-binding')
register('AGY-MCP','agy-server-endpoint')
register('AGY-PL','agy-plugin-name agy-plugin-details')
register('AGY-HK','agy-hook-map agy-hook-event')
register('AGY-RL','agy-rule-trigger agy-rule-glob agy-rule-size')
register('AGY-AG','agy-agent-header agy-agent-description')
register('GRK-AG','grok-agent-header grok-agent-description')
register('GRK-CFG','grok-array grok-scope grok-model')
register('GRK-MCP','grok-command')
register('GRK-HK','grok-handler grok-event grok-matcher')
register('GRK-PL','grok-plugin-name grok-plugin-parent')
register('GRK-SK','grok-skill-tools grok-skill-boolean')
register('KR-RV','- kiro-review-list kiro-review-id kiro-review-patterns kiro-review-field kiro-review-confidence')
register('GRK-WF','grok-workflow-placement grok-workflow-field - grok-workflow-phase')
prior={r['id'] for r in rows('tree-remaining')}
unpaired={r['id'] for r in rows('catalog') if r['agnix_target']=='no_pair'}
assert len(prior)==201 and len(unpaired)==55 and not prior&unpaired
seen=set()
with open('new-evidence.csv','w') as f:
    out=csv.writer(f)
    out.writerow(['id','group','peer_delta','related_diagnostic','state'])
    for group,ids in [('target',prior),('clients',unpaired)]:
        peer,ours=rows(group+'-peer'),rows(group+'-ours')
        assert len(peer)==len(ours)==len(ids) and {a['id'] for a in peer}==ids
        for a,b in zip(peer,ours):
            k=a['id']
            assert k==b['id']
            hit=k in a['delta'].split()
            if hit:
                assert mapping[k] in b['delta'].split(),(k,b)
                seen.add(k)
            out.writerow([k,group,hit,mapping.get(k,''),'related' if hit else 'unconfirmed'])
        print(group,len(ids&seen),'related',len(ids-seen),'unconfirmed')
assert seen==set(mapping) and len(seen)==50
