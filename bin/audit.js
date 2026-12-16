'use strict';
// Static checks only. Treat all repository text as untrusted input.
function audit({ read, exists, matchesTarget, rules, readme, prTemplate, decisions, tools }) {
  const results = [];
  function add(id, label, ok, fix, blocking = false) {
    const status = ok == null ? 'skipped' : ok ? 'pass' : 'fail';
    results.push({ id, label, status, blocking: blocking && status === 'fail', fix: ok ? null : fix });
  }
  const doc = readme && read(readme);
  const pkgExists = exists('package.json');
  const record = x => x && typeof x === 'object' && !Array.isArray(x);
  const parse = file => {
    try { const data = JSON.parse(read(file)); return record(data) ? data : null; }
    catch { return null; }
  };
  const pkg = pkgExists && parse('package.json');
  const scripts = pkg && record(pkg.scripts) ? pkg.scripts : {};
  const declared = name => Object.hasOwn(scripts, name) && typeof scripts[name] === 'string' &&
    scripts[name].trim() && !/no test specified/i.test(scripts[name]);
  const managers = {npm:['package-lock.json','npm-shrinkwrap.json'],pnpm:['pnpm-lock.yaml'],
    yarn:['yarn.lock'],bun:['bun.lock','bun.lockb']};
  const found = Object.keys(managers).filter(k => managers[k].some(exists));
  const pm = typeof pkg?.packageManager === 'string' ? pkg.packageManager.split('@')[0] : '';
  const instructions = rules.map(read).filter(Boolean);
  const allRules = instructions.join('\n');
  const cmdPattern = /\b(npm|pnpm|yarn|bun)\s+(?:run(?:-script)?\s+([\w:@./-]+)|((?:test|build|lint|start|dev|typecheck|check)(?:[:_-][\w-]+)?))(?=[\s`"';&|),]|$)/g;
  const clean = text => text.replace(/^```diff[^\n]*\n[\s\S]*?^```/gm, '')
    .split('\n').filter(line => !/<e\.g\./.test(line)).join('\n');
  const commands = text => Array.from(clean(text).matchAll(cmdPattern), m =>
    ({ manager:m[1], name:(m[2] || m[3]).replace(/\.$/, '') }));
  const ai = commands(allRules);
  const docs = commands(doc || '');
  const list = [...ai,...docs];
  const rootOnly = pkg && !pkg.workspaces && !exists('pnpm-workspace.yaml');
  const node = (id, label, condition, fix, block=false) =>
    add(id, label, pkg ? condition : null, fix, block);

  add('manifest', 'Readable JSON manifest', pkgExists ? !!pkg : null, 'Check package.json syntax and size.', true);
  node('scripts','Script table', record(pkg?.scripts), 'Define project commands in scripts.');
  node('test','Real test script', Boolean(declared('test')), 'Replace placeholder tests with your test runner.');
  node('build','Build script', Boolean(declared('build')), 'Document the build or explain why none is needed.');
  node('lint','Lint script', Boolean(declared('lint')), 'Add a lint command if relevant.');
  node('types','TypeScript verification', exists('tsconfig.json') ? Boolean(declared('typecheck') || declared('check')) : null,
    'Document a TypeScript check.');
  node('script-values','Usable script entries', Object.keys(scripts).length ? Object.keys(scripts).every(k => !!declared(k)) : null,
    'Remove empty or placeholder scripts.');
  node('node-version','Node version guidance', Boolean(pkg?.engines?.node || exists('.nvmrc') || exists('.node-version')),
    'Specify the supported Node version.');
  node('manager','Pinned package manager', /^[\w-]+@\d/.test(pkg?.packageManager || ''), 'Record the package manager and version.');
  node('lock','Dependency lock', pkg?.dependencies || pkg?.devDependencies ? found.length > 0 : null, 'Include the lockfile used by the team.');
  node('lock-conflict','One manager at the root',found.length ? found.length === 1 : null,'Review conflicting lockfiles.');
  node('lock-match','Manager agrees with lockfile', pm && found.length ? found.includes(pm) : null,'Reconcile packageManager and lockfile.',true);
  node('runtime-deps','Stable runtime dependency ranges',record(pkg?.dependencies) ?
    !Object.values(pkg.dependencies).some(v => ['*','latest',''].includes(v)) : null,'Review wildcard and latest dependencies.');
  // Check literal root-relative targets only. Never invoke a runtime or resolve modules.
  const pathCommands = text => {
    const targets = new Set();
    const prefix = /(?:^|[`$;&|]|\b[Rr]un |[Tt]est command: )[ \t]*(python3?|pytest|go)[ \t]+([^\n`;&|]+)/gm;
    for (const [,runner,args] of clean(text).matchAll(prefix)) {
      const parts = args.trim().split(/[ \t]+/);
      const go = runner === 'go';
      if (go && !['build','test'].includes(parts.shift())) continue;
      const pytest = runner === 'pytest' || (!go && parts[0] === '-m' && parts[1] === 'pytest');
      if (pytest && runner !== 'pytest') parts.splice(0,2);
      const arg = parts[0] || '';
      const target = pytest ? arg.split('::')[0] : arg;
      if (!/^(?:\.\/)?[\w-][\w./-]*$/.test(target) || target.length > 240 ||
          target.split('/').includes('..')) continue;
      if (go && target.startsWith('./') && !target.endsWith('.go')) {
        const dir = target.replace(/\/\.\.\.$/,'');
        if (/^\.\/[\w-][\w./-]*$/.test(dir) && !dir.includes('...')) targets.add(dir + '/');
      } else if (target.endsWith(go ? '.go' : '.py')) targets.add(target);
    }
    return [...targets];
  };
  for (const [source, calls, text] of [['agent',ai,allRules],['guide',docs,doc || '']]) {
    const paths = pathCommands(text);
    const scriptsChecked = calls.length && (!pkg || rootOnly);
    const absent = scriptsChecked ? [...new Set(calls.filter(c=>!declared(c.name)).map(c=>c.name))] : [];
    const missing = paths.slice(0,128).filter(p=>!matchesTarget(p));
    const fixes = [];
    if (paths.length > 128) fixes.push('More than 128 command paths. Review remaining targets manually.');
    if (absent.length) fixes.push('Compare instructions with package.json scripts. Replace missing or placeholder commands: '+absent.slice(0,5).join(', '));
    if (missing.length) fixes.push('Check '+missing.length+' missing or inaccessible Python or Go target(s) relative to the repository root.');
    const evaluated = calls.length ? scriptsChecked : paths.length > 0;
    add(source+'-commands',(source==='agent'?'Agent':'README')+' command declarations and paths',
      fixes.length ? false : evaluated || null, fixes.join(' '),true);
  }
  node('command-manager','Documented package manager matches',list.length && pm ? list.every(c => c.manager === pm) : null,
    'Use the declared package manager in examples.');
  node('recursive','No direct script recursion',Object.keys(scripts).length ?
    !Object.entries(scripts).some(([k,v])=> typeof v==='string' && commands(v).some(c=>c.name===k)) : null,
    'Check scripts for a direct call to themselves.',true);
  node('entry','CLI entry points exist',pkg?.bin ? (typeof pkg.bin==='string'?[pkg.bin]:Object.values(pkg.bin))
    .every(f=>typeof f==='string' && exists(f)) : null,'Restore missing bin files or correct the paths.');
  node('workspace','Workspace scope verified',pkg && !rootOnly && list.length ? false : null,
    'Workspace commands need manual review. Run the check in each package.');
  if (pkg && !rootOnly && list.length) results[results.length-1].blocking=true;

  function signals(group, text, patterns) {
    for (const [name, label, re, fix] of patterns)
      add(group+'-'+name, label, text ? re.test(text) : null, fix);
  }
  signals('docs',doc,[
    ['title','README title',/^#\s+\S/m,'Name the project with a Markdown heading.'],
    ['install','Setup steps',/\b(install|setup|quickstart|download|npx|getting started)\b/i,'Add reproducible installation steps.'],
    ['example','Runnable example',/^```(sh|bash|console|shell|zsh|powershell)/im,'Show one shell example.'],
    ['verify','Verification steps',/\b(tests?|verify|checks?|validate)\b/i,'Explain how to check the result.'],
    ['config','Configuration guidance',/\b(configur\w*|environment|options|flags)\b/i,'Describe configuration options.'],
    ['limits','Limitations',/\b(limitations?|scope|unsupported|cannot|unchecked)\b/i,'State what remains unchecked.'],
    ['license','License reference',/\blicen[sc]e\b/i,'Link the license.'],
    ['support','Support path',/\b(issues?|support|troubleshooting|help)\b/i,'Explain where to report problems.']
  ]);
  const links = Array.from((doc||'').matchAll(/\]\(([^\s)#?]+)(?:[#?][^)]*)?\)/g),m=>m[1])
    .filter(x=>!/^([a-z]+:|\/)/i.test(x));
  add('links','README relative links resolve',links.length ? links.every(x=>{
    try{return exists(decodeURIComponent(x));}catch{return false;}
  }):null,'Check relative links against files in the repository.');
  signals('ai',allRules,[
    ['scope','Change scope',/\b(scope|unrelated|out of scope)\b/i,'Define boundaries for unrelated changes.'],
    ['approval','Human approval',/\b(ask|approv\w*|permission|consent)\b/i,'State when to request approval.'],
    ['secret','Secret handling',/\b(secrets?|credentials?|tokens?)\b/i,'Document how to handle credentials.'],
    ['tests','Verification duty',/\b(test\w*|verify|checks?)\b/i,'Require test evidence.'],
    ['branch','Branch workflow',/\bbranch(es)?\b/i,'Ask agents to use a feature branch.'],
    ['pr','Review workflow',/pull request|\bPRs?\b/i,'Describe how to open a review.'],
    ['deps','Dependency policy',/dependenc\w*/i,'Set expectations for adding packages.'],
    ['history','History protection',/force[- ]push|reset --hard|rewrite history/i,'Clarify destructive Git operations.'],
    ['decision','Decision references',/decisions?|\bADR\b/i,'Link important technical decisions.'],
    ['evidence','Evidence in reports',/output|evidence|results?/i,'Request commands and outcomes in the summary.']
  ]);
  const lines=allRules.split(/\r?\n/);
  const contradictions=[
    ['push','direct pushes',/\bpush\b.{0,30}\b(main|master)\b/i],
    ['merge','automatic merges',/\b(auto[- ]?merge|merge (?:it |the PR )?yourself)\b/i],
    ['tests','skipping tests',/\bskip (?:the )?tests?\b/i],
    ['approval','bypassing approval',/\b(?:bypass|skip) (?:human )?(?:review|approval)\b/i]
  ];
  for (const [id,label,re] of contradictions) {
    const related = lines.filter(l=>re.test(l));
    const deny = /never|do not|don't|must not|forbid|\bno\b|cannot/i;
    const allow = /always|you may|allowed|must |feel free|^\s*[-*]?\s*(push|auto[- ]?merge|skip|bypass)\b/i;
    add('conflict-'+id,'Consistent rules for '+label,related.length ?
      !(related.some(l=>deny.test(l)) && related.some(l=>!deny.test(l)&&allow.test(l))) : null,
      'Resolve conflicting instructions about '+label+' before delegating.',true);
  }
  signals('review',prTemplate && !prTemplate.endsWith('/') && read(prTemplate),[
    ['test','PR test evidence',/test|verif|check command/i,'Ask what was tested.'],
    ['why','PR rationale',/why|reason|purpose|motivation/i,'Ask why this change is needed.'],
    ['risk','PR risk review',/risk|secret|security|sensitive/i,'Include a risk check.'],
    ['scope','PR scope check',/scope|unrelated|files changed/i,'Clarify the scope of the diff.']
  ]);
  signals('adr',decisions && read(decisions),[
    ['status','Decision status',/status|accepted|superseded/i,'Distinguish proposed and accepted decisions.'],
    ['tradeoff','Decision consequences',/trade.?off|consequences?|alternatives/i,'Capture alternatives and consequences.']
  ]);
  for (const [id,label,files] of [
    ['license','License file',['LICENSE','LICENSE.md','LICENSE.txt']],
    ['security','Vulnerability reporting policy',['SECURITY.md','.github/SECURITY.md','docs/SECURITY.md']],
    ['contribute','Contribution guide',['CONTRIBUTING.md','.github/CONTRIBUTING.md','docs/CONTRIBUTING.md']],
    ['owners','Review ownership',['CODEOWNERS','.github/CODEOWNERS','docs/CODEOWNERS']],
    ['changes','Release history',['CHANGELOG.md','CHANGES.md','HISTORY.md']]
  ]) add(id,label,files.some(exists),'Consider adding '+files[0]+' if applicable.');
  return results;
}
module.exports = audit;
