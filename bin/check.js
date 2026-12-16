#!/usr/bin/env node
'use strict';
// Founder Repo Check: zero-dependency scan for AI coding guardrail files.
// Usage: npx github:suppelabs/founder-repo-os-community [path] [--json] [--min <score>]

const fs = require('fs');
const path = require('path');

const { spawnSync } = require('child_process');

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
function envState(root) {
  if (!fs.existsSync(path.join(root, '.git'))) return 'unknown';
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name]) => !/^GIT_/i.test(name)));
  const git = (...args) => spawnSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], {
    cwd: root, env, shell: false, windowsHide: true, timeout: 3000,
    stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8'
  });
  const dir = git('rev-parse', '--is-inside-work-tree', '--show-prefix');
  if (dir.status !== 0 || !/^true\r?\n\r?\n$/.test(dir.stdout)) return 'unknown';
  const index = git('ls-files', '-z', '--', '.env');
  if (index.status !== 0) return 'unknown';
  if (index.stdout) return index.stdout.split('\0').includes('.env') ? 'tracked' : 'unknown';
  try {
    if (!fs.lstatSync(path.join(root, '.env')).isFile()) return 'unknown';
  } catch (error) {
    if (error.code !== 'ENOENT') return 'unknown';
  }
  const result = git('check-ignore', '--quiet', '--', '.env');
  if (result.status === 0) return 'ignored';
  return result.status === 1 ? 'unignored' : 'unknown';
}

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  console.log(`Founder Repo Check: checks local setup coverage.

Usage: founder-repo-check [path] [--json] [--min <score>] [--no-color]
       founder-repo-check init [path]   copy the kit files into a repo (never overwrites)

  path          repository root (default: current directory)
  --tools=list  choose codex,claude,cursor,copilot (comma-separated, default all)
  --plan        preview missing templates as a diff
  --apply=HASH  confirm the exact plan for this directory
  --share       print only anonymous totals
  --html=FILE   save a private HTML report to a new file
  --badge=FILE  save a score badge to a new SVG file
  --card=FILE   save anonymous totals as a new SVG image
  --refresh-badge  create or refresh founder-repo-check.svg in the scanned root
  --json        print machine-readable JSON
  --min <n>     exit with code 1 if score < n (for CI)
  --no-color    disable colors`);
  process.exit(0);
}
const supported = ['codex', 'claude', 'cursor', 'copilot'];
const selection = args.filter(a => a.startsWith('--tools='));
const tools = selection.length ? [...new Set(selection[0].slice(8).split(','))] : supported;
if (selection.length > 1 || args.includes('--tools') || tools.some(t => !supported.includes(t))) {
  console.error('Use --tools=codex,claude,cursor,copilot or a subset.');
  process.exit(2);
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
const modes = ['--plan','--json','--share','init'].filter(a=>args.includes(a)).length + Number(Boolean(apply));
if (modes > 1 || args.some(a=>a.startsWith('-') && !/^--(plan|no-color|json|share|min|refresh-badge|(tools|apply|html|badge|card)=.+)$/.test(a)))
  invalid('Invalid or conflicting options. See --help.');
if (args[0] === 'init' || args.includes('--plan') || apply) {
  if (html || badge || card || refreshBadge || args.includes('--min')) invalid('Separate template changes from scan options.');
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
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
  console.error(`Not a directory: ${root}`); process.exit(2);
}

const color = !json && process.stdout.isTTY && !args.includes('--no-color') && !process.env.NO_COLOR;
const c = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = (s) => c(32, s), red = (s) => c(31, s), yellow = (s) => c(33, s), dim = (s) => c(2, s), bold = (s) => c(1, s);

const { read, exists, listDir, matchesTarget } = require('./files')(root);
const firstExisting = (list) => list.find(exists) || null;
const agentsFile = firstExisting(['AGENTS.md', 'agents.md']);
const rulesFile = firstExisting(['AI_AGENT_RULES.md', 'docs/AI_AGENT_RULES.md']);
const cursorRules = listDir('.cursor/rules').filter((f) => f.endsWith('.mdc') || f.endsWith('.md'));
const prTemplate = findPrTemplate(root);
const decisions = firstExisting(['docs/DECISIONS.md', 'DECISIONS.md', 'docs/adr', 'docs/decisions', 'adr']);
const readme = firstExisting(['README.md', 'readme.md', 'README']);
const envStatus = envState(root);
const envAdvice = {
  unknown: 'Run this check at the Git worktree root with Git available.',
  tracked: 'Review the tracked .env with your team. Ignore rules do not untrack files.',
  unignored: 'Add /.env to .gitignore and verify the effective rule with Git.',
};

const rules = [agentsFile, rulesFile, tools.includes('claude') && firstExisting(['CLAUDE.md','.claude/CLAUDE.md']),
  tools.includes('copilot') && '.github/copilot-instructions.md',
  tools.includes('cursor') && '.cursorrules',
  ...(tools.includes('cursor') ? cursorRules.slice(0, 40).map(f => '.cursor/rules/' + f) : [])
].filter(Boolean);
const ruleText = rules.map(read).join('\n');
const audit = require('./audit')({ read, exists, matchesTarget, rules, readme, prTemplate, decisions, tools });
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
  { id: 'readme', label: 'README.md', desc: 'what it is, how to run it', pts: 10, ok: !!readme && read(readme).trim().length > 100,
    fix: 'Write a README with purpose, setup and run instructions.' },
  { id: 'gitignore', label: 'Local Git ignores .env', desc: 'root .env is untracked and ignored here', pts: 10,
    ok: envStatus === 'ignored', fix: envAdvice[envStatus] },
  { id: 'envexample', label: '.env.example', desc: 'documented env var names', pts: 5, ok: exists('.env.example') || exists('.env.sample') || exists('.env.template'),
    fix: 'Add .env.example listing variable names (no values).' },
];

const selected = checks.filter(x => !supported.includes(x.id) || tools.includes(x.id));
const possible = selected.reduce((sum, x) => sum + x.pts, 0);
const warnings = blockers.map(x => x.label + " — " + x.fix);
if (!contextFilled) warnings.push('Project context is missing or incomplete. Replace placeholders in AGENTS.md.');
if (envStatus === 'unknown') warnings.push('Could not verify local Git ignore status for .env. No points awarded.');
if (envStatus === 'tracked') warnings.push('.env is already tracked in the Git index. Review before sharing.');
if (envStatus === 'unignored' && exists('.env')) warnings.push('.env is present and not ignored by Git.');
const earned = selected.reduce((s, x) => s + (x.ok ? x.pts : 0), 0);
const coverage = Math.round(100 * earned / possible);
const score = blockers.length || envStatus === 'tracked' || (envStatus === 'unignored' && exists('.env'))
  ? Math.min(coverage, 49) : coverage;
const grade = warnings.length ? 'REVIEW REQUIRED' : score >= 80 ? 'WELL DOCUMENTED' : 'INCOMPLETE';
const KIT = 'https://github.com/suppelabs/founder-repo-os-community';
const SCORECARD = 'https://www.founderrepoos.com/scorecard?utm_source=cli&utm_medium=cli&utm_campaign=kit';

let summary;
try {
  summary = require('./report')({ html, badge, card, refreshBadge, root, selected, audit, warnings, score, coverage, grade });
} catch (error) {
  invalid('Export failed: ' + error.message);
}
if (args.includes('--share')) console.log(summary);
else if (json) {
  console.log(JSON.stringify({ root, score, coverage, audit, max: 100, grade, envStatus, possible, earned, tools, branchProtection: 'unchecked',
    checks: selected.map(({ id, label, pts, ok, fix }) => ({ id, label, points: pts, ok, fix: ok ? undefined : fix })),
    warnings }, null, 2));
} else {
  console.log(`\n${bold('Founder Repo Check')}  ${dim('· ' + root)}\n`);
  for (const x of selected) {
    const mark = x.ok ? green('✔') : red('✘');
    console.log(`  ${mark} ${x.label.padEnd(33)} ${dim(x.desc)}`);
  }
  const reviewed = audit.filter(x => x.status !== 'skipped');
  const gaps = reviewed.filter(x => x.status === 'fail');
  console.log('  Additional checks: %d evaluated, %d skipped, %d findings', reviewed.length, audit.length-reviewed.length, gaps.length);
  for (const x of gaps.filter(x => !x.blocking).slice(0, 4)) console.log('  · ' + x.label + ' — ' + x.fix);
  for (const w of warnings) console.log(`\n  ${yellow('⚠')} ${w}`);
  const g = !warnings.length && score >= 80 ? green(grade) : score >= 50 ? yellow(grade) : red(grade);
  console.log(`\n  ${bold(`Setup coverage: ${coverage}/100 · Readiness: ${score}/100`)}  ·  ${g}`);
  console.log('  Local files only. Branch protection and agent behavior are unchecked.');
  const missing = selected.filter((x) => !x.ok).sort((a, b) => b.pts - a.pts).slice(0, 3);
  if (missing.length) {
    console.log(`\n  ${bold('Next fixes:')}`);
    for (const x of missing) console.log(`   ${dim(`${x.pts}pt`.padStart(3))}  ${x.fix}`);
    console.log(`\n  Free rule files: ${KIT}`);
  }
  console.log(`  Deeper check (15 questions, runs in your browser): ${SCORECARD}\n`);
}

if (min !== null && score < min) process.exit(1);
