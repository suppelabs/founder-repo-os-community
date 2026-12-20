#!/usr/bin/env node
'use strict';
// Founder Repo Check: zero-dependency scan for AI coding guardrail files.
// Usage: npx github:suppelabs/founder-repo-os-community [path] [--json] [--min <score>]

const fs = require('fs');
const path = require('path');

const { execFile } = require('child_process');

const defaultPrTemplate = '.github/pull_request_template.md';

// Share one definition between scan and init, including alternate template folders.
function findPrTemplate(root) {
  function entries(relative) {
    try {
      if (relative && !require('./files')(root).exists(relative)) return [];
      return fs.readdirSync(path.join(root, relative), { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error; // Never assume an unreadable template directory is empty.
    }
  }
  for (const base of ['.github', '', 'docs']) {
    for (const entry of entries(base)) {
      const file = path.posix.join(base, entry.name);
      const name = entry.name.toLowerCase();
      if (name === 'pull_request_template.md' && entry.isFile()) return file;
      if (name === 'pull_request_template' && entry.isDirectory() &&
          entries(file).some(item => item.isFile() && !item.name.startsWith('.'))) {
        return file + '/';
      }
    }
  }
  return null;
}

// Inspect the root path in Git's index and ignore rules, never its contents.
async function envState(root,gitBinary) {
  if (!fs.existsSync(path.join(root, '.git'))) return 'unknown';
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name]) => !/^GIT_/i.test(name)));
  const git = (...args) => new Promise(resolve=>execFile(gitBinary, ['--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], {
    cwd: root, env, shell: false, windowsHide: true, timeout: 3000,
    encoding: 'utf8', maxBuffer:65536
  },(error,stdout)=>resolve({status:error ? error.code : 0,stdout})));
  const [dir,index,result] = await Promise.all([
    git('rev-parse', '--is-inside-work-tree', '--show-prefix'),
    git('ls-files', '-z', '--', '.env'),
    git('check-ignore', '--quiet', '--', '.env')
  ]);
  if (dir.status !== 0 || !/^true\r?\n\r?\n$/.test(dir.stdout)) return 'unknown';
  if (index.status !== 0) return 'unknown';
  if (index.stdout) return index.stdout.split('\0').includes('.env') ? 'tracked' : 'unknown';
  try {
    if (!fs.lstatSync(path.join(root, '.env')).isFile()) return 'unknown';
  } catch (error) {
    if (error.code !== 'ENOENT') return 'unknown';
  }
  if (result.status === 0) return 'ignored';
  return result.status === 1 ? 'unignored' : 'unknown';
}

async function main(args,gitBinary='git',reportOnly=false){
if (args.includes('-h') || args.includes('--help')) {
  console.log(`Founder Repo Check: checks local setup coverage.

Recovery: founder-repo-check [path] --restore=<backup-id> [--confirm=<digest>]
Usage: founder-repo-check [path] [--json] [--min <score>] [--no-color]
       founder-repo-check init [path]   copy the kit files into a repo (never overwrites)

  --demo        try a sample without reading a project
  --start       show up to three priorities
  path          repository root (default: current directory)
  --tools=list  choose codex,claude,cursor,copilot (comma-separated, default sync targets)
  --fix         preview shared policy, checklist and PR template changes
  --sync        preview managed instructions from AI_AGENT_RULES.md
  --import=TOOL  preview a rule import into the central share block (amazonq, continue, junie, kiro, gemini, aider, windsurf, cline, roo or original tools)\n  --confirm=HASH  apply a reviewed fix or sync plan
  --plan        preview missing templates as a diff
  --apply=HASH  confirm the exact plan for this directory
  --explain     list weighted deductions and score limits\n  --share       print only anonymous totals
  --html=FILE   save a private HTML report to a new file
  --badge=FILE  save a score badge to a new SVG file
  --card=FILE   save anonymous totals as a new SVG image
  --refresh-badge  create or refresh founder-repo-check.svg in the scanned root
  --json        print machine-readable JSON\n  --repeat [--apple-git] [path]  scan now, press Enter to rescan, q to quit
  --stream [--apple-git]  read one JSON directory string per line, return fresh JSON reports
  --trend=a.json,b.json   compare 2–32 snapshots in supplied order
  --snapshot=FILE   save fingerprints in a new root JSON file
  --baseline=FILE   compare with a saved snapshot in the same project
  --fail-on-new     exit 1 if comparison finds new issues
  --min <n>     exit with code 1 if score < n (for CI)
  --no-color    disable colors`);
  process.exit(0);
}
const supported = ['codex', 'claude', 'cursor', 'copilot'];
const adaptersByName=require('./adapters');
const selection = args.filter(a => a.startsWith('--tools='));
const tools = selection.length ? [...new Set(selection[0].slice(8).split(','))] : supported;
if (selection.length > 1 || args.includes('--tools') || tools.some(t => !Object.hasOwn(adaptersByName,t))) {
  console.error('Use --tools=codex,claude,cursor,copilot or select amazonq,continue,junie,kiro,gemini,aider,windsurf,cline,roo.');
  process.exit(2);
}
const trend=args.find(a=>a.startsWith('--trend='));
if(trend){
 const paths=args.filter(a=>!a.startsWith('-'));
 if(paths.length>1||args.length!==paths.length+1)invalid('Use --trend separately.');
 try{console.log(require('./trend')(paths[0]||'.',trend.slice(8).split(',')));}
 catch{invalid('Use 2–32 distinct, compatible root snapshots in chronological order.');}
 return;
}
const restoring=args.find(a=>a.startsWith('--restore='));
if(restoring){
 try {require('./changes')(restoring.slice(2),args,tools);}
 catch {invalid('Restore refused. Verify the backup, project and current files.');}
 process.exit(0);
}
const importing=args.find(a=>a.startsWith('--import='));
if (importing || args.includes('--fix') || args.includes('--sync')) {
  try { require('./changes')(importing ? importing.slice(2) : args.includes('--fix')?'fix':'sync',args,tools); }
  catch { invalid('Cannot apply this plan. Inspect paths, share markers and permissions, then preview again.'); }
  process.exit(0);
}
const adapters = {
  'CLAUDE.md': 'claude', '.github/copilot-instructions.md': 'copilot',
  '.cursor/rules/guardrails.mdc': 'cursor', '.cursor/rules/pull-requests.mdc': 'cursor',
};
function invalid(message) { console.error(message); process.exit(2); }
function option(name) {
  const values = args.filter(a => a.startsWith('--'+name+'='));
  if (values.length > 1 || values[0]?.endsWith('=')) invalid('Invalid --'+name);
  return values[0]?.slice(name.length+3);
}
const cardIdx = args.indexOf('--card');
if (cardIdx >= 0) {
  const name = args[cardIdx + 1];
  if (!name || name.startsWith('-')) invalid('Expected --card FILE.svg');
  args.splice(cardIdx, 2, '--card='+name);
}
const card = option('card'), refreshBadge = args.includes('--refresh-badge');
if (card && !/\.svg$/i.test(card)) invalid('Expected --card FILE.svg');
if (refreshBadge && args.filter(a => a === '--refresh-badge').length > 1)
  invalid('Repeated --refresh-badge.');
const apply = option('apply'), html = option('html'), badge = option('badge');
const snapshot=option('snapshot'),baseline=option('baseline'),failNew=args.includes('--fail-on-new');
if(failNew && !baseline)invalid('Use --fail-on-new with --baseline=FILE.');
const modes = ['--plan','--json','--share','init'].filter(a=>args.includes(a)).length + Number(Boolean(apply));
if (modes > 1 || args.some(a=>a.startsWith('-') && !/^--(plan|explain|no-color|json|share|min|refresh-badge|fail-on-new|(snapshot|baseline|tools|apply|html|badge|card)=.+)$/.test(a)))
  invalid('Invalid or conflicting options. See --help.');
if (args[0] === 'init' || args.includes('--plan') || apply) {
  if (snapshot || baseline || html || badge || card || refreshBadge || args.includes('--min')) invalid('Separate template changes from scan options.');
  const targets = args.slice(args[0]==='init'?1:0).filter(a=>!a.startsWith('--'));
  if (targets.length>1) invalid('Choose one directory.');
  const target = fs.realpathSync(targets[0] || '.');
  const kitRoot = path.join(__dirname, '..');
  const files = ['AGENTS.md', 'CLAUDE.md', 'AI_AGENT_RULES.md', '.cursor/rules/guardrails.mdc',
    '.cursor/rules/pull-requests.mdc', '.github/copilot-instructions.md', defaultPrTemplate,
    'docs/DECISIONS.md', 'docs/REVIEW_CHECKLIST.md'];
  if (!fs.existsSync(target)) { console.error(`Not a directory: ${target}`); process.exit(2); }
  console.log(`\nChecking template destinations in ${target}\n`);
  // Reject linked destinations before installing even the first template.
  for (const file of files) {
    if (adapters[file] && !tools.includes(adapters[file])) continue;
    let current = target;
    for (const part of file.split('/')) {
      current = path.join(current, part);
      if (fs.lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) {
        console.error('Review linked template paths before installing.');
        process.exit(2);
      }
    }
  }
  const existingPr = findPrTemplate(target);
  const { exists, listDir } = require('./files')(target);
  const equivalents = {
    'AGENTS.md': ['agents.md'], 'CLAUDE.md': ['.claude/CLAUDE.md'],
    'AI_AGENT_RULES.md': ['docs/AI_AGENT_RULES.md'],
    'docs/DECISIONS.md': ['DECISIONS.md','docs/adr','docs/decisions','adr'],
    'docs/REVIEW_CHECKLIST.md': ['REVIEW_CHECKLIST.md','.github/REVIEW_CHECKLIST.md']
  };
  const plan = [];
  for (const file of files) {
    if (adapters[file] && !tools.includes(adapters[file])) continue;
    if (file === defaultPrTemplate && existingPr || exists(file) || equivalents[file]?.some(exists) ||
        (adapters[file] === 'cursor' && (exists('.cursorrules') || listDir('.cursor/rules').length))) {
      console.log('  skip    '+file+(file===defaultPrTemplate && existingPr ? ' (existing PR template: '+existingPr+')' : ''));
      continue;
    }
    const body = require('./files')(kitRoot).read(file).split('\n<!-- Kit maintainers only -->')[0];
    if (!body) invalid('Template unavailable: '+file);
    plan.push({file,body});
  }
  const hash = require('crypto').createHash('sha256').update(JSON.stringify([target,tools,plan])).digest('hex');
  if (args.includes('--plan')) {
    for (const {file,body} of plan) console.log('--- /dev/null\n+++ b/'+file+'\n+'+body.trimEnd().replace(/\n/g,'\n+'));
    console.log(plan.length ? 'Repeat with the same target and tools, replacing --plan with --apply='+hash : 'No additions.');
    process.exit(0);
  }
  if (apply && apply !== hash) invalid('Plan changed or confirmation invalid. Run --plan again.');
  require('./recovery').save(target,plan.map(({file,body})=>({name:file,before:null,after:body})));
  for (const {file,body} of plan) {
    const dest = path.join(target,file);
    fs.mkdirSync(path.dirname(dest), {recursive:true});
    fs.writeFileSync(dest,body,{flag:'wx'});
    console.log('  added   '+file);
  }
  console.log(`\nNext: fill in "Project context" in AGENTS.md, commit on a branch, open a PR.\n`);
  process.exit(0);
}
const json = args.includes('--json');
let min = null;
const minIdx = args.indexOf('--min');
if (minIdx !== -1) {
  min = Number(args[minIdx + 1]);
  if (!Number.isFinite(min)) { console.error('--min needs a number'); process.exit(2); }
}
const positional = args.filter((a, i) => !a.startsWith('--') && !(minIdx !== -1 && i === minIdx + 1));
if (positional.length > 1) invalid('Choose one repository directory.');
const root = path.resolve(positional[0] || '.');
if (!fs.statSync(root,{throwIfNoEntry:false})?.isDirectory()) {
  console.error(`Not a directory: ${root}`); process.exit(2);
}

const color = !json && process.stdout.isTTY && !args.includes('--no-color') && !process.env.NO_COLOR;
const c = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = (s) => c(32, s), red = (s) => c(31, s), yellow = (s) => c(33, s), dim = (s) => c(2, s), bold = (s) => c(1, s);

const pendingEnv=envState(root,gitBinary);
const files=require('./files')(root,true);
const { read, exists, listDir, matchesTarget } = files;
const firstExisting = (list) => list.find(exists) || null;
const agentsFile = firstExisting(['AGENTS.md', 'agents.md']);
const rulesFile = firstExisting(['AI_AGENT_RULES.md', 'docs/AI_AGENT_RULES.md']);
const cursorRules = listDir('.cursor/rules').filter((f) => f.endsWith('.mdc') || f.endsWith('.md'));
const prTemplate = findPrTemplate(root);
const decisions = firstExisting(['docs/DECISIONS.md', 'DECISIONS.md', 'docs/adr', 'docs/decisions', 'adr']);
const readme = require('./document').locate({listDir,matchesTarget});

const envAdvice = {
  unknown: 'Run this check at the Git worktree root with Git available.',
  tracked: 'Review the tracked .env with your team. Ignore rules do not untrack files.',
  unignored: 'Add /.env to .gitignore and verify the effective rule with Git.',
};

const extras=Object.keys(adaptersByName).filter(k=>!supported.includes(k) && (!selection.length || tools.includes(k)));
const otherRules=extras.flatMap(k=>{
  const file=adaptersByName[k],dir=path.posix.dirname(file);
  return dir==='.'?[file]:listDir(dir).filter(n=>/\.md$/i.test(n)).sort().slice(0,40).map(n=>dir+'/'+n);
});
if(!selection.length || tools.includes('windsurf')) otherRules.push('.windsurfrules');
const rules = [...require("./scopes").discover(files,tools),...otherRules.filter(exists),agentsFile, rulesFile, tools.includes('claude') && firstExisting(['CLAUDE.md','.claude/CLAUDE.md']),
  tools.includes('copilot') && '.github/copilot-instructions.md',
  tools.includes('cursor') && '.cursorrules',
  ...(tools.includes('cursor') ? cursorRules.slice(0, 40).map(f => '.cursor/rules/' + f) : [])
].filter(Boolean);
const ruleText = rules.map(read).join('\n');
const audit = require('./audit')({ listDir, read, exists, matchesTarget, rules, readme, prTemplate, decisions, tools });
const envStatus=await pendingEnv;
const blockers = audit.filter(x => x.blocking);
const agentsText = agentsFile ? read(agentsFile) : '';
const contextFilled = agentsFile && agentsText.trim().length > 200 &&
  !/<one sentence|<e\.g\.|<insert|\[your (?:project|stack|command)/i.test(agentsText) &&
  /test|lint|check/i.test(agentsText);

const checks = [
  { id: 'agents', label: 'AGENTS.md', desc: 'project context + rules for agents', pts: 5, ok: !!agentsFile,
    fix: 'Add AGENTS.md (read by Codex, Cursor, Copilot and most agents).' },
  { id: 'context', label: 'AGENTS.md context filled', desc: 'replace the kit placeholders', pts: 25, ok: !!contextFilled,
    fix: 'Fill in the "Project context" placeholders in AGENTS.md.' },
  { id: 'claude', label: 'CLAUDE.md', desc: 'Claude Code instructions', pts: 5, ok: exists('CLAUDE.md') || exists('.claude/CLAUDE.md'),
    fix: 'Add CLAUDE.md that imports AGENTS.md (@AGENTS.md).' },
  { id: 'cursor', label: '.cursor/rules/*.mdc', desc: 'Cursor rules', pts: 5, ok: cursorRules.length > 0 || exists('.cursorrules'),
    fix: 'Add .cursor/rules/guardrails.mdc with alwaysApply: true.' },
  { id: 'copilot', label: '.github/copilot-instructions.md', desc: 'GitHub Copilot instructions', pts: 5, ok: exists('.github/copilot-instructions.md'),
    fix: 'Add .github/copilot-instructions.md.' },
  { id: 'rules', label: 'AI_AGENT_RULES.md', desc: 'scope, git & secrets rules', pts: 5, ok: !!rulesFile,
    fix: 'Add AI_AGENT_RULES.md as single source of truth for agent rules.' },
  { id: 'mainrule', label: 'No-direct-write-to-main rule', desc: 'agents told never to push to main', pts: 5,
    ok: /(never|do not|don't|no)[^\n]{0,60}(push|commit|write)[^\n]{0,40}`?(main|master)`?/i.test(ruleText),
    fix: 'State explicitly in your rules: never commit or push to main.' },
  { id: 'pr', label: 'Pull request template', desc: 'review gates for AI PRs', pts: 10, ok: !!prTemplate,
    fix: 'Add .github/pull_request_template.md with scope + testing checks.' },
  { id: 'decisions', label: 'Decision log', desc: 'docs/DECISIONS.md or ADRs', pts: 5, ok: !!decisions,
    fix: 'Add docs/DECISIONS.md so agents stop re-litigating choices.' },
  { id: 'checklist', label: 'Review checklist', desc: 'docs/REVIEW_CHECKLIST.md', pts: 5,
    ok: !!firstExisting(['docs/REVIEW_CHECKLIST.md', 'REVIEW_CHECKLIST.md', '.github/REVIEW_CHECKLIST.md']),
    fix: 'Add docs/REVIEW_CHECKLIST.md for merging AI code.' },
  { id: 'readme', label: readme || 'README', desc: 'what it is, how to run it', pts: 10, ok: !!readme && read(readme).trim().length > 100,
    fix: 'Write a Markdown, RST or AsciiDoc README with purpose, setup and run instructions.' },
  { id: 'gitignore', label: 'Local Git ignores .env', desc: 'root .env is untracked and ignored here', pts: 10,
    ok: envStatus === 'ignored', fix: envAdvice[envStatus] },
  { id: 'envexample', label: '.env.example', desc: 'documented env var names', pts: 5, ok: exists('.env.example') || exists('.env.sample') || exists('.env.template'),
    fix: 'Add .env.example listing variable names (no values).' },
];

const selected = checks.filter(x => !supported.includes(x.id) || tools.includes(x.id));
const possible = selected.reduce((sum, x) => sum + x.pts, 0);
const warnings = blockers.map(x => x.label + " — " + x.fix);
if (!contextFilled) warnings.push('Project context is missing or incomplete. '+(!agentsFile?'Add AGENTS.md.':agentsText.trim().length<=200?'Expand AGENTS.md beyond 200 characters.':!/test|lint|check/i.test(agentsText)?'Describe the verification command.':'Replace placeholders in AGENTS.md.'));
if (envStatus === 'unknown') warnings.push('Could not verify local Git ignore status for .env. No points awarded.');
if (envStatus === 'tracked') warnings.push('.env is already tracked in the Git index. Review before sharing.');
if (envStatus === 'unignored' && exists('.env')) warnings.push('.env is present and not ignored by Git.');
const earned = selected.reduce((s, x) => s + (x.ok ? x.pts : 0), 0);
const coverage = Math.round(100 * earned / possible);
const readiness = require('./readiness')(files,{selected,audit,envStatus,rules,readme,prTemplate,decisions});
const {score} = readiness;
const why={runner:'Runner or dependency could not be confirmed.',assertions:'No usable assertion evidence in the inspected tests.',
 context:'Project details or verification instructions are incomplete.',sample:'A usable example environment file was not found.',
 checklist:'The review checklist lacks usable evidence.',env:'Git protection for .env is not confirmed.'};
for (const g of readiness.groups) for (const x of g.evidence) {
  if (['not verified','needs review','failed'].includes(x.state) && !audit.some(a=>a.id===x.id))
    warnings.push(x.id+' ('+x.state+') — '+(why[x.id]||'Expected evidence is missing or incomplete.')+' '+x.advice);
}
const inventory=['.claude/settings.json','.cursorignore','CHANGELOG.md','.gitattributes','.editorconfig','llms.txt','.mcp.json','mcp.json','.cursor/mcp.json','.vscode/mcp.json','.windsurf/mcp.json',...rules]
  .filter(matchesTarget);
const extra=require('./inspect')({fileSize:files.fileSize,entries:files.entries,read,exists,matchesTarget,rules,readme,prTemplate,listDir});
const format=d=>(d.file?JSON.stringify(d.file)+(d.line?':'+d.line:'')+' ':'')+d.cause+
  (d.related?' See '+JSON.stringify(d.related.file)+':'+d.related.line+'.':'')+(d.fix && d.fix!==d.cause?' '+d.fix:'');
const diagnostics=audit.filter(x=>x.status==='fail').map(x=>({
  id:x.id,file:x.file||null,line:x.line||null,related:x.related,
  cause:x.cause||x.label+' check failed.',fix:x.fix
}));
for(const x of selected.filter(x=>!x.ok)) diagnostics.push({id:'missing-'+x.id,file:null,line:null,cause:why[x.id]||'Missing or incomplete evidence for '+x.label+'.',fix:x.fix});
for(const w of warnings.slice(blockers.length)) diagnostics.push({id:'review',file:null,line:null,cause:w,fix:null});
diagnostics.push(...extra);
warnings.splice(0,blockers.length,...diagnostics.filter(x=>blockers.some(b=>b.id===x.id)).map(format));
warnings.push(...extra.map(format));
let delta;
try{delta=require('./history')({root,score,tools:selection.length?tools:tools.concat(extras),diagnostics,baseline,snapshot});}
catch{invalid('Check baseline schema, tool selection and snapshot filename. Use a new root JSON file.');}
const grade = warnings.length ? 'REVIEW REQUIRED' : score >= 80 ? 'WELL DOCUMENTED' : 'INCOMPLETE';
const publicationAdvice=require('./publication')(files);
const KIT = 'https://github.com/suppelabs/founder-repo-os-community';
const SCORECARD = 'https://www.founderrepoos.com/scorecard?utm_source=cli&utm_medium=cli&utm_campaign=kit';

const report=(reportOnly || json) ? { inventory,...(publicationAdvice.length?{publicationAdvice}:{}),diagnostics,delta,root, readiness, score, coverage, audit, max: 100, grade, envStatus, possible, earned, tools, branchProtection: 'unchecked',
    checks: selected.map(({ id, label, pts, ok, fix }) => ({ id, label, points: pts, ok, fix: ok ? undefined : fix })),
    warnings } : null;
if(reportOnly)return report;
let summary;
if(html || badge || card || refreshBadge || args.includes('--share'))try {
  summary = require('./report')({ delta, html, badge, card, refreshBadge, root, readiness, selected, audit, warnings, score, coverage, grade });
} catch (error) {
  invalid('Export failed: ' + error.message);
}
if (args.includes('--share')) {
  console.log(summary);
  if(process.env.FRC_ACTION_SUMMARY==='1') console.log(require('./pr-summary')(audit,diagnostics));
}
else if (json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`\n${bold('Founder Repo Check')}  ${dim('· ' + root)}\n`);
  for (const x of selected) {
    const mark = x.ok ? green('✔') : red('✘');
    console.log(`  ${mark} ${x.label.padEnd(33)} ${dim(x.desc)}`);
  }
  for(const item of publicationAdvice)console.log('  Publishing tip ('+item.file+'): '+item.cause);
  if(inventory.length)console.log('  Local inventory: '+inventory.map(f=>JSON.stringify(f)).join(', '));
  const reviewed = audit.filter(x => x.status !== 'skipped');
  const gaps = reviewed.filter(x => x.status === 'fail');
  console.log('  Additional checks: %d evaluated, %d skipped, %d findings', reviewed.length, audit.length-reviewed.length, gaps.length);
  for (const x of gaps.filter(x => !x.blocking).slice(0, 4)) console.log('  · ' + x.label + ' — ' + x.fix);
  if(delta) console.log('  Score %d → %d | %d new | %d resolved',delta.previous,score,delta.added.length,delta.resolved.length);
  if(delta) for(const d of delta.added)console.log('  + '+format(d));
  for (const w of warnings) console.log(`\n  ${yellow('⚠')} ${w}`);
  for (const group of readiness.groups) console.log('  '+group.label+' '+(group.applicable?group.points+'/'+group.weight:'not scored'));
  console.log('  '+readiness.stack+' · '+readiness.recommendation);
  for (const item of readiness.ecosystems.languages) console.log('  '+item.language+' · '+item.tests+' test files · '+item.assertions+' with assertion signals');
  if (readiness.cargo) console.log('  Cargo manifests '+readiness.cargo.manifests+' · test attributes '+readiness.cargo.tests);
  if (args.includes('--explain')) {
    for (const x of readiness.deductions) console.log('  −'+x.points+' · '+x.group+' · '+x.id+' — '+x.advice);
    console.log('  Before limits '+readiness.raw+'/100 (rounded)');
  }
  if (readiness.cap<100) console.log('  Static readiness ceiling '+readiness.cap+' · '+readiness.reasons.join(', '));
  const g = !warnings.length && score >= 80 ? green(grade) : score >= 50 ? yellow(grade) : red(grade);
  console.log(`\n  ${bold(`Setup coverage: ${coverage}/100 · Readiness: ${score}/100`)}  ·  ${g}`);
  console.log('  Local files only. Branch protection and agent behavior are unchecked.');
  if (readiness.deductions.length) {
    console.log(bold('  Next fixes'));
    for (const x of readiness.deductions.slice(0,3)) console.log('  '+x.advice);
  }
  console.log(`  Deeper check (15 questions, runs in your browser): ${SCORECARD}\n`);
}

if ((min !== null && score < min) || (failNew && delta.added.length)) process.exitCode=1;

}
module.exports=(root,git,human=false)=>main(human?[path.resolve(root)]:[path.resolve(root),'--json'],git,!human);
if(require.main===module){
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--demo')require('./quick-demo');
  else if(args[0]==='--start'){process.argv.splice(2,1);require('./first');}
  else if(['--stream','--repeat'].includes(args[0]))require('./batch').start(args.slice(1),args[0]);
  else main(args).catch(()=>{console.error('Scan failed. Check input files and permissions.');process.exitCode=2;});
}
