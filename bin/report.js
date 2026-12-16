'use strict';
const fs = require('fs');
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const path = require('path');
const { randomBytes } = require('crypto');

function badgeSvg(score, grade) {
  const ink = grade === 'WELL DOCUMENTED' ? '#cbff58' : '#ffd694';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="298" height="24" role="img" aria-label="Founder Repo Check · ${score}/100 · ${grade}">
<rect width="298" height="24" rx="4" fill="#19221e"/>
<g font-family="sans-serif" fill="white" font-size="12">
<text x="8" y="16">Founder Repo Check</text>
<text x="137" y="16" fill="${ink}">${score}/100</text>
<text x="192" y="16" font-size="9" fill="${ink}">${grade}</text>
</g></svg>`;
}

// Only replace exact, previously generated badge markup at one fixed path.
// Rename within the same directory so readers never see a partial badge.
function refresh(root, data) {
  const file = path.join(root, 'founder-repo-check.svg');
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return fs.writeFileSync(file, data, {flag:'wx', mode:0o600});
  const refuse = () => { throw new Error('Refusing to overwrite an unmanaged founder-repo-check.svg'); };
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 1024) refuse();
  const old = fs.readFileSync(file,'utf8');
  const match = old.match(/ · (100|[1-9]?\d)\/100 · (WELL DOCUMENTED|REVIEW REQUIRED|INCOMPLETE)"/);
  if (!match || old !== badgeSvg(Number(match[1]),match[2])) refuse();
  if (old === data) return;
  const temp = file + '.' + randomBytes(12).toString('hex');
  const fd = fs.openSync(temp,'wx',0o600);
  try {
    try { fs.writeFileSync(fd,data); } finally { fs.closeSync(fd); }
    const now = fs.lstatSync(file);
    if (now.ino !== stat.ino || now.dev !== stat.dev || now.nlink !== 1 || now.ctimeMs !== stat.ctimeMs) refuse();
    fs.renameSync(temp,file);
  } finally { fs.rmSync(temp,{force:true}); }
}

// Public image deliberately has no paths, file contents, project identifiers or URLs.
function scoreCard(score, grade, count) {
  const ink = grade === 'WELL DOCUMENTED' ? '#cbff58' : '#ffd694';
  const stats = [['pass','Passed'],['fail','Findings'],['skipped','Skipped']];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title">
<title id="title">Founder Repo Check · ${score}/100 · ${grade}. ${count('pass')} passed, ${count('fail')} findings, ${count('skipped')} skipped.</title>
<rect width="1200" height="630" fill="#0b100f"/>
<rect x="64" y="57" width="26" height="26" fill="#cfff50"/>
<g font-family="Arial, sans-serif" fill="#f3f6f1">
<text x="107" y="81" font-size="31" font-weight="700">Founder Repo Check</text>
<text x="1136" y="79" text-anchor="end" fill="#b9c9bf" font-size="23">LOCAL SCAN</text>
<path d="M64 122H1136M64 522H1136" stroke="#394640" stroke-width="2"/>
<text x="64" y="234" font-size="54" font-weight="700">AI coding readiness</text>
<text x="64" y="286" fill="${ink}" font-size="25" letter-spacing="3">${grade}</text>
${stats.map(([status,label],i)=>`<g transform="translate(${64+218*i} 349)">
<rect width="202" height="126" rx="15" fill="#18221e"/>
<text x="22" y="59" font-size="46" font-weight="700">${count(status)}</text>
<text x="22" y="99" font-size="25" fill="#bccdc5">${label}</text></g>`).join('')}
<g transform="translate(960 322)">
<circle r="152" stroke="#2a3530" stroke-width="18" fill="none"/>
<circle r="152" stroke="${ink}" stroke-width="18" fill="none" transform="rotate(-90)" stroke-dasharray="${304*Math.PI*score/100} ${304*Math.PI}"/>
<text y="23" text-anchor="middle" font-size="108" font-weight="700">${score}</text>
<text y="77" text-anchor="middle" font-size="29" fill="#bccdc5">out of 100</text></g>
<text x="64" y="586" font-size="24" fill="#bccdc5">Static checks only · No security certification</text>
<text x="1136" y="586" text-anchor="end" font-size="24" fill="#cfff50">founderrepoos.com</text>
</g></svg>`;
}

module.exports = ({ html, badge, card, refreshBadge, root, selected, audit, warnings, score, coverage, grade }) => {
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
  if (card) save(card, scoreCard(score, grade, count));
  if (refreshBadge) refresh(root, badgeSvg(score, grade));
  return summary;
};
