'use strict';
// Native controls keep private reports interactive without scripts or network access.
module.exports=function dashboard({delta,rows,score,grade,coverage,readiness:r,warnings,esc}) {
  const limits=new Set(r.reasons);
  const items=[];
  for(const g of r.groups) for(const x of g.evidence) {
    if(['verified','not applicable'].includes(x.state)) continue;
    const entry=rows.find(y=>y.id===x.id);
    const points=r.deductions.find(d=>d.group===g.label && d.id===x.id)?.points||0;
    const rank=entry?.blocking || (x.id==='env' && r.cap===49 && limits.has('env'))?0:limits.has(x.id)?1:2;
    const title=entry?.label || ({runner:'Test runner',assertions:'Test assertions',env:'Environment file protection',
      sample:'Environment template',context:'Project context',checklist:'Review checklist'})[x.id] || x.id;
    items.push({rank,points,title,group:g.label,advice:x.advice||r.recommendation,state:x.state});
  }
  items.sort((a,b)=>a.rank-b.rank || b.points-a.points);
  const pass=rows.filter(x=>x.status==='pass');
  const skipped=rows.filter(x=>x.status==='skipped');
  const list=a=>'<ul>'+a.map(x=>'<li>'+esc(x.label)+'</li>').join('')+'</ul>';
  const tasks=items.map((x,i)=>'<details class="task p'+x.rank+'"'+(i===0?' open':'')+'><summary><span class="tag">'+
    ['Blocker','Review','Improve'][x.rank]+'</span><span>'+esc(x.title)+'</span><small>'+
    (x.points?'−'+x.points+' pts':'Check')+'</small></summary><p>'+esc(x.advice)+'</p><small>'+esc(x.group)+' · '+esc(x.state)+'</small></details>').join('');
  const groups=r.groups.map(g=>'<div class="metric"><div>'+esc(g.label)+'<b>'+
    (g.applicable?g.points+' / '+g.weight:'Not scored')+'</b></div><meter min="0" max="'+g.weight+'" value="'+g.points+'" aria-label="'+esc(g.label)+'"></meter></div>').join('');
  const css=[
    '*{box-sizing:border-box}body{background:#0b100f;color:#f5f8f6;font:16px/1.5 system-ui,sans-serif;margin:0}main{max-width:1060px;margin:auto;padding:28px 5% 60px;overflow-wrap:anywhere}',
    'header,.metric div,.hero,nav{display:flex;align-items:center;justify-content:space-between;gap:12px}header{font-weight:750;border-bottom:1px solid #33413b;padding-bottom:20px}header b{color:#cbff58}small,footer,li{color:#afc0b9}small{font-size:13px;font-weight:500}',
    'h1,h2,p{margin:0}h1{font-size:clamp(28px,4vw,48px);letter-spacing:-.04em;line-height:1.13}h2{font-size:22px;letter-spacing:-.03em;margin:12px 0}p{color:#c3d1c9;margin:12px 0;max-width:65ch}strong{font-size:12px;color:#ffcb86;letter-spacing:.08em}',
    '.hero{padding:38px 0}.dial{flex:none;display:grid;place-items:center;width:158px;aspect-ratio:1;border-radius:50%;background:conic-gradient(#cbff58 '+score+'%,#29332e 0)}.dial div{display:grid;place-content:center;text-align:center;width:90%;height:90%;border-radius:50%;background:#0b100f}.dial b{font-size:50px;line-height:1.1}',
    '.box,details{background:#141c19;border:1px solid #314038;border-radius:14px;padding:18px;margin:10px 0}.box{border-left:4px solid #cbff58;margin:0 0 28px}.box b{color:#cbff58;font-size:12px;letter-spacing:.09em}.box p{margin:6px 0 0}',
    'nav{justify-content:flex-start;flex-wrap:wrap;margin:0 0 18px;gap:6px}label,summary{cursor:pointer}label{padding:9px 14px;border:1px solid #425046;border-radius:30px;font-weight:650;font-size:14px}input{position:absolute;opacity:0;width:1px;height:1px}section{display:none}',
    ...['tasks','areas','audit'].map(id=>'#'+id+':checked~.'+id+'{display:block}#'+id+':checked~nav [for='+id+']{background:#cbff58;color:#101610}#'+id+':focus-visible~nav [for='+id+']{outline:2px solid white;outline-offset:3px}'),
    'summary{font-weight:650}summary:focus-visible{outline:2px solid #cbff58}.task summary{display:grid;grid-template-columns:80px 1fr auto 16px;align-items:center;gap:10px}.task summary::-webkit-details-marker{display:none}.task summary:after{content:"+";font-size:20px}.task[open] summary:after{content:"−"}.tag{color:#cbff58;font:600 12px system-ui}.p0 .tag{color:#ff9789}.p1 .tag{color:#ffcb86}.metric{padding:12px 0}.metric b{font-size:14px;white-space:nowrap}meter{width:100%;height:17px}meter::-webkit-meter-optimum-value{background:#cbff58}meter::-moz-meter-bar{background:#cbff58}footer{margin-top:30px;font-size:13px}',
    '@media(max-width:600px){main{padding:20px 16px}.hero{padding:24px 0;align-items:flex-start}.dial{width:90px}.dial b{font-size:30px}.hero p{font-size:14px}label{padding:9px;font-size:13px}.task summary{grid-template-columns:1fr auto 14px}.tag{grid-column:1/-1}details{padding:14px}header{font-size:14px}header small{font-size:11px}}'
  ].join('');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>Founder Repo Check · Local report</title><style>'+css+'</style>'+
    '<main><header><span><b>■</b> Founder Repo Check</span><small>PRIVATE · OFFLINE</small></header>'+
    (delta?'<article><h2>Changes since last scan</h2><p>'+delta.previous+' → '+score+' / 100</p>'+
      '<meter min="0" max="100" value="'+delta.previous+'"></meter> → <meter min="0" max="100" value="'+score+'"></meter>'+
      '<details open><summary>New issues · '+delta.added.length+'</summary>'+delta.added.map(d=>'<p>+ '+esc(d.file||d.id)+(d.line?' · '+d.line:'')+' · '+esc(d.cause)+' '+esc(d.fix||'')+'</p>').join('')+'</details>'+
      '<details><summary>Resolved · '+delta.resolved.length+'</summary>'+delta.resolved.map(id=>'<p>✓ '+esc(id)+'</p>').join('')+'</details></article>':'')+
    '<div class="hero"><div><strong>'+esc(grade)+'</strong><h1>Repository readiness</h1><p>'+esc(r.stack)+' · '+coverage+'% setup coverage</p></div><div class="dial"><div><b>'+score+'</b><small>out of 100</small></div></div></div>'+
    '<div class="box"><b>START HERE</b><p>'+esc(items[0]?.advice||r.recommendation)+'</p></div>'+
    '<input aria-label="Next steps" type="radio" name="view" id="tasks" checked><input aria-label="Scoring" type="radio" name="view" id="areas"><input aria-label="Evidence" type="radio" name="view" id="audit">'+
    '<nav aria-label="Report views"><label for="tasks">Next steps · '+items.length+'</label><label for="areas">Scoring</label><label for="audit">Evidence</label></nav>'+
    '<section class="tasks">'+(tasks||'<p>No scored issues found. Review the evidence before relying on this result.</p>')+'</section>'+
    '<section class="areas"><h2>Score breakdown</h2>'+groups+'<p>Raw score '+r.raw+'/100 · Ceiling '+r.cap+'/100</p><p>'+esc(r.reasons.join(', '))+'</p><small>Only scored groups count toward the total. Displayed deductions are rounded.</small></section>'+
    '<section class="audit"><h2>Evidence</h2><p>'+esc(r.recommendation)+'</p>'+
    r.ecosystems.languages.map(x=>'<p>'+esc(x.language)+' · '+x.sources+' files · '+x.tests+' with test signals · '+x.assertions+' with assertions</p>').join('')+
    (r.ecosystems.limited?'<p>File inspection reached a limit. Additional evidence may exist.</p>':'')+
    (r.cargo?'<p>Cargo · '+r.cargo.manifests+' manifests · '+r.cargo.tests+' test attributes</p>':'')+
    '<details><summary>Review notes · '+warnings.length+'</summary>'+warnings.map(w=>'<p>'+esc(w)+'</p>').join('')+'</details>'+
    '<details><summary>Passed checks · '+pass.length+'</summary>'+list(pass)+'</details><details><summary>Skipped checks · '+skipped.length+'</summary>'+list(skipped)+'</details>'+
    '<details><summary>All failed checks</summary>'+list(rows.filter(x=>x.status==='fail'))+'</details></section>'+
    '<footer>Static review only. No project commands ran. This score cannot certify security. Keep this report private.</footer></main></html>';
};
