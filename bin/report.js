'use strict';
const fs = require('fs');
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
module.exports = ({ html, badge, selected, audit, warnings, score, coverage, grade }) => {
  const rows = selected.map(x => ({ ...x, status: x.ok ? 'pass' : 'fail' })).concat(audit);
  const count = status => rows.filter(x => x.status === status).length;
  const summary = 'Founder Repo Check · '+score+'/100 · '+grade+' · '+count('pass')+' passed · '+
    count('fail')+' findings · '+count('skipped')+' skipped';
  const save = (name,data) => fs.writeFileSync(name,data,{flag:'wx',mode:0o600});
  if (html) {
    const list = status => rows.filter(x=>x.status===status).map(x=>'<li><b>'+esc(x.label)+
      '</b>'+(status==='fail'?'<br>'+esc(x.fix):'')+'</li>').join('');
    save(html, '<!doctype html><html lang="en"><meta charset="utf-8">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">'+
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Founder Repo Check</title>'+
      '<style>body{background:#101512;color:#f5faf2;font:17px/1.6 system-ui;margin:6vw auto;padding:0 6vw;max-width:760px;overflow-wrap:anywhere}h1{font-size:clamp(36px,9vw,84px);margin:0;color:#cbff58}li,details{padding:16px;border-top:1px solid #405045}strong{color:#ffd694}summary{cursor:pointer}ul{padding:0;list-style:none}li{color:#bccec1}b{color:white}</style>'+
      '<main>FOUNDER REPO CHECK · LOCAL REPORT<h1>'+score+'/100</h1><strong>'+grade+'</strong> · '+coverage+'% setup coverage'+
      '<p>Static review only. No project commands ran. This score cannot certify security.</p>'+
      warnings.map(w=>'<p><strong>'+esc(w)+'</strong></p>').join('')+
      '<h2>Next steps ('+count('fail')+')</h2><ul>'+list('fail')+'</ul>'+
      ['pass','skipped'].map(s=>'<details><summary>'+count(s)+(s==='pass'?' passed':' skipped')+'</summary><ul>'+list(s)+'</ul></details>').join('')+'</main></html>');
  }
  if (badge) save(badge,'<svg xmlns="http://www.w3.org/2000/svg" width="216" height="24" role="img" aria-label="'+summary+'">'+
    '<rect width="216" height="24" rx="4" fill="#19221e"/><g font-family="sans-serif" font-size="12" fill="white"><text x="8" y="16">Founder Repo Check</text><text x="148" y="16" fill="'+
    (warnings.length||score<80?'#ffd694':'#cbff58')+'">'+score+'/100</text></g></svg>');
  return summary;
};
