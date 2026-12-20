'use strict';
// Static checks only. Treat all repository text as untrusted input.
function audit({ listDir, read, exists, matchesTarget, rules, readme, prTemplate, decisions, tools }) {
  const results = [];
  function add(id, label, ok, fix, blocking = false) {
    const status = ok == null ? 'skipped' : ok ? 'pass' : 'fail';
    results.push({ id, label, status, blocking: blocking && status === 'fail', fix: ok ? null : fix });
  }
  const doc = readme && require('./document').normalize(readme, read(readme));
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
  const context=require('./context');
  const scoped=context.workspace(pkg,{read,listDir,matchesTarget});
  const cmdPattern = /\b(npm|pnpm|yarn|bun)[ \t]+(?:run(?:-script)?[ \t]+(?:(["'])([\w:@./+-]+(?: [\w:@./+-]+)*)\2|([\w:@./+-]+))|((?:test|build|lint|start|dev|typecheck|check)(?:[:_-][\w-]+)?))(?=\.?(?:[\s`"';&|),]|$))/g;
  const clean = text => text.replace(/^```diff[^\n]*\n[\s\S]*?^```/gm, '')
    .split('\n').filter(line => !/<e\.g\./.test(line)).join('\n');
  const commands = text => {
    const calls=[];
    if(!text.includes('npm')&&!text.includes('yarn')&&!text.includes('bun'))return calls;
    const specific=/\b(npm|pnpm|yarn)[ \t]+(?:--workspace|-w|--filter|workspace)[= \t]+([\w@./-]+)[ \t]+(?:run[ \t]+)?([\w:@./+-]+)/g;
    for (const raw of clean(text).split('\n')) {
      if(!raw.includes('npm')&&!raw.includes('yarn')&&!raw.includes('bun'))continue;
      const line=require('./npm-options')(raw);
      for (const m of line.matchAll(specific)) calls.push({manager:m[1],selector:m[2],name:m[3]});
      for (const m of line.matchAll(cmdPattern)) {
        if(m[4]?.startsWith('-'))continue;
        const scope=/^[ \t]+(?:--workspace|-w|--filter)(?:[= \t]+([\w@./-]+)|s\b)/.exec(line.slice(m.index+m[0].length));
        calls.push({manager:m[1],name:m[3]||(m[4]||m[5]).replace(/\.$/,''),selector:scope && (scope[1]||'*')});
      }
    }
    return calls;
  };
  const ai = commands(allRules);
  // Guide filtering preserves line boundaries. Skip it if no runner can match.
  const guide = doc && /npm|yarn|bun|python|pytest|go|<!--/.test(doc) ? context.guide(doc) : '';
  const docs = commands(guide);
  const list = [...ai,...docs];
  const rootOnly = pkg && !pkg.workspaces && !scoped.hasPackages;
  const inspect = require('./script-evidence')(scripts, matchesTarget);
  const testIssue = pkg && Object.hasOwn(scripts,'test') ? inspect('test') : null;
  // Inspect only the front matter of selected Cursor files, never body examples.
  const flags = [];
  let badFlag;
  for (const name of rules.filter(n => n.endsWith('.mdc'))) {
    const lines = read(name).split(/\r?\n/);
    if (lines[0]?.trim() !== '---') continue;
    const end = lines.indexOf('---', 1);
    if (end < 0) continue;
    for (const line of lines.slice(1, end)) {
      const field = /^alwaysApply\s*:\s*([^#]*)/.exec(line);
      if (field) {
        flags.push(field[1].trim());
        if(!/^(true|false)$/i.test(field[1].trim())) badFlag={file:name,line:lines.indexOf(line)+1,cause:'alwaysApply is not an unquoted boolean.'};
      }
    }
  }
  add('cursor-apply','Cursor alwaysApply uses a boolean',
    flags.length ? flags.every(v => /^(true|false)$/i.test(v)) : null,
    'Use an unquoted true or false for alwaysApply in Cursor rule front matter.', true);
  if(badFlag) Object.assign(results.at(-1),badFlag);
  const node = (id, label, condition, fix, block=false) =>
    add(id, label, pkg ? condition : null, fix, block);

  add('manifest', 'Readable JSON manifest', pkgExists ? !!pkg : null, 'Check package.json syntax and size.', true);
  node('scripts','Script table', record(pkg?.scripts), 'Define project commands in scripts.');
  node('test','Static test script review', testIssue === undefined ? null : Boolean(declared('test')) && !testIssue,
    testIssue || 'Declare the project test command.', Boolean(testIssue));
  if(testIssue) Object.assign(results.at(-1),{file:'package.json',line:read('package.json').split('\n').findIndex(l=>/"test"\s*:/.test(l))+1||null,cause:testIssue});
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
  node('lock-match','Manager agrees with lockfile', Object.hasOwn(managers,pm) && found.length ? found.includes(pm) : null,'Reconcile packageManager and lockfile.',true);
  node('runtime-deps','Stable runtime dependency ranges',record(pkg?.dependencies) ?
    !Object.values(pkg.dependencies).some(v => ['*','latest',''].includes(v)) : null,'Review wildcard and latest dependencies.');
  // Check literal root-relative targets only. Never invoke a runtime or resolve modules.
  const pathCommands = text => {
    if(!text.includes('python')&&!text.includes('pytest')&&!text.includes('go'))return [];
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
  for (const [source, calls, text] of [['agent',ai,allRules],['guide',docs,guide]]) {
    const paths = pathCommands(text);
    const rootCalls=calls.filter(c=>!c.selector && (rootOnly || !pkg || declared(c.name)));
    const scriptsChecked = rootCalls.length;
    const absent = scriptsChecked ? [...new Set(rootCalls.filter(c=>!declared(c.name)).map(c=>c.name))] : [];
    const missing = paths.slice(0,128).filter(p=>!matchesTarget(p));
    const fixes = [];
    if (paths.length > 128) fixes.push('More than 128 command paths. Review remaining targets manually.');
    if (absent.length) fixes.push('Compare instructions with package.json scripts. Replace missing or placeholder commands: '+absent.slice(0,5).join(', '));
    let uncertain = calls.length>128;
    for (const c of calls.slice(0,128)) {
      if (c.selector) {
        const issue=scoped.lookup(c.name,c.selector);
        if (issue===undefined) uncertain=true;
        else if (issue) fixes.push(issue);
      } else if (!rootOnly && pkg && !declared(c.name)) uncertain=true;
    }
    if (scriptsChecked && pkg) {
      const names = [...new Set(rootCalls.map(c => c.name))];
      const evidence = names.slice(0,128).filter(declared).map(name => inspect(name));
      uncertain ||= evidence.includes(undefined);
      const issues = new Set(evidence.filter(Boolean));
      if (names.length > 128) issues.add('Review remaining scripts manually (limit 128).');
      fixes.push(...issues);
    }
    if (missing.length) fixes.push('Check '+missing.length+' missing or inaccessible Python or Go target(s) relative to the repository root.');
    const evaluated = calls.length ? true : paths.length > 0;
    add(source+'-commands',(source==='agent'?'Agent':'README')+' command declarations and paths',
      fixes.length ? false : uncertain ? null : evaluated || null,
      uncertain && !fixes.length ? 'Check the package directory, workspace selector and shell syntax manually.' : fixes.join(' '),true);
    if(fixes.length){
      const row=results.at(-1);
      row.cause=fixes.join(' ');
      for(const file of source==='agent'?rules:[readme].filter(Boolean)){
        const line=read(file).split('\n').findIndex(l=>commands(l).some(c=>absent.includes(c.name) ||
          (!c.selector && declared(c.name) && inspect(c.name))) || missing.some(p=>l.includes(p)));
        if(line>=0){Object.assign(row,{file,line:line+1});break;}
      }
    }
  }
  node('command-manager','Documented package manager matches',list.length && pm ? list.every(c => c.manager === pm) : null,
    'Use the declared package manager in examples.');
  node('recursive','No direct script recursion',Object.keys(scripts).length ?
    !Object.entries(scripts).some(([k,v])=> typeof v==='string' && context.recursive(k,v)) : null,
    'Check scripts for a direct call to themselves.',true);
  node('entry','CLI entry points exist',pkg?.bin ? (typeof pkg.bin==='string'?[pkg.bin]:Object.values(pkg.bin))
    .every(f=>typeof f==='string' && exists(f)) : null,'Restore missing bin files or correct the paths.');
  node('workspace','Workspace scope verified',pkg && !rootOnly ? scoped.count>0 && !scoped.incomplete : null,
    'Workspace commands need manual review. Run the check in each package.');
  if (pkg && !rootOnly) {
    const item=results[results.length-1];
    item.members=scoped.count;
    if (scoped.incomplete) item.status='skipped';
  }

  function signals(group, text, patterns) {
    for (const [name, label, re, fix] of patterns) {
      const input = group==='docs' && name==='verify' ? prose : text;
      add(group+'-'+name, label, text ? re.test(input) : null, fix);
    }
  }
  const visible = doc && doc.replace(/<!--[\s\S]*?-->/g,'');
  const prose = visible && visible.replace(/^[ \t]*\x60{3}[^\n]*\n[\s\S]*?^[ \t]*\x60{3}[ \t]*$/gm,'');
  signals('docs',visible,[
    ['title','README title',/^#\s+\S/m,'Name the project with a Markdown heading.'],
    ['install','Setup steps',/\b(?:install|download|npx|setup|set up|clone)\s+[\w@./-]+|\b(?:npm ci|npm install|pnpm install|yarn install|bun install|pip install|go get)\b/i,'Add reproducible installation steps.'],
    ['example','Runnable example',/^```(sh|bash|console|shell|zsh|powershell)/im,'Show one shell example.'],
    ['verify','Verification steps',/\b(?:verify|validate|confirm|expect(?:ed)?|check|run (?:the )?tests?)\s+[\w\x60*]+|\b(?:tests?|checks?) (?:pass|succeed|should)\b/i,'Explain how to check the result.'],
    ['config','Configuration guidance',/\b(configur\w*|environment|options|flags)\b/i,'Describe configuration options.'],
    ['limits','Limitations',/\b(limitations?|scope|unsupported|cannot|unchecked)\b/i,'State what remains unchecked.'],
    ['license','License reference',/\blicen[sc]e\b/i,'Link the license.'],
    ['support','Support path',/\b(issues?|support|troubleshooting|help)\b/i,'Explain where to report problems.']
  ]);
  const links=doc?require('./links').links(readme,doc,exists):[];
  const broken=links.find(x=>!x.ok);
  add('links','README relative links resolve',broken?false:links.length && links.length<2048?true:null,
    'Check relative links against files in the repository.');
  if(broken)Object.assign(results.at(-1),{file:readme,line:broken.line,
    cause:'A relative README target is missing, inaccessible or malformed.'});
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
  for (const c of require('./policy').conflicts(rules,read)) {
    const bad=c.allow && c.deny;
    add(c.id,'Consistent rules for '+c.label,c.seen ? !bad : null,
      'Resolve conflicting instructions about '+c.label+'. '+c.fix,true);
    if(bad) Object.assign(results.at(-1),{...c.allow,related:c.deny,
      cause:'This instruction permits '+c.label+' while another forbids it.'});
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
  const reasons={
    manifest:'The manifest is unreadable, invalid JSON or not an object.',
    scripts:'No scripts object was found.',test:'A usable test command is missing.',
    build:'The build script is missing or empty.',lint:'The lint script is missing or empty.',
    types:'A TypeScript project has no typecheck or check script.',
    'script-values':'A script is empty, a placeholder or not a string.',
    'node-version':'No Node version declaration was found.',
    manager:'No versioned package manager declaration was found.',
    lock:'Dependencies are declared without a recognised lockfile.',
    'lock-conflict':'Multiple package manager lockfiles are present.',
    'lock-match':'The declared manager has no matching lockfile.',
    'runtime-deps':'A dependency uses a wildcard, latest or an empty range.',
    'command-manager':'At least one documented command uses a different manager.',
    recursive:'A package script directly calls itself.',
    entry:'A declared executable target is missing or inaccessible.',
    workspace:'The workspace could not be fully resolved.'
  };
  for(const item of results)if(item.status==='fail' && !item.cause){
    item.cause=reasons[item.id] || 'No matching evidence found for '+item.label+'.';
    if(reasons[item.id]) item.file='package.json';
    if(item.id.startsWith('docs-'))item.file=readme;
    if(item.id.startsWith('review-'))item.file=prTemplate;
  }
  return results;
}
module.exports = audit;
