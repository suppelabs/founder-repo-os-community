'use strict';
// Run separately with node test/community-regressions.test.js. No network or real credentials.
const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const cli = path.resolve(__dirname, '../bin/check.js');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'founder-kit-'));
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name))),
  HOME: root, XDG_CONFIG_HOME: root, GIT_CONFIG_NOSYSTEM: '1'
};
const run = (cwd, file, args, extra = {}) => execFileSync(file, args, {
  cwd, shell: false, env: { ...env, ...extra }, encoding: 'utf8', timeout: 15000
});
const git = (cwd, ...args) => run(cwd, 'git', args);
const scan = (cwd, extra) => JSON.parse(run(cwd, process.execPath, [cli, '--json'], extra));
const check = (report, id) => report.checks.find(item => item.id === id).ok;
const fixture = (...parts) => {
  const dir = path.join(root, ...parts);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};
let passes = 0;
function verifyEnv(dir, expected, extra) {
  const report = scan(dir, extra);
  assert.equal(report.envStatus, expected);
  assert.equal(check(report, 'gitignore'), expected === 'ignored');
  if (expected !== 'ignored') assert.ok(report.warnings.some(w => w.includes('.env')));
  passes++;
}
try {
  const repo = fixture('sample project');
  const ignore = text => fs.writeFileSync(path.join(repo, '.gitignore'), text);
  fs.writeFileSync(path.join(repo, '.env'), '');
  ignore('.env\n');
  verifyEnv(repo, 'unknown');
  git(repo, 'init', '-q');
  verifyEnv(repo, 'unknown', { PATH: fixture('no-git') });
  verifyEnv(repo, 'ignored');
  verifyEnv(fixture('sample project', 'nested'), 'unknown');
  ignore('.env.example\n');
  verifyEnv(repo, 'unignored');
  ignore('.env*\n!.env\n');
  verifyEnv(repo, 'unignored');
  ignore('.env*\n!.env.example\n');
  verifyEnv(repo, 'ignored');
  ignore('/.env\n');
  verifyEnv(repo, 'ignored');
  git(repo, 'add', '-f', '--', '.env');
  verifyEnv(repo, 'tracked');
  verifyEnv(repo, 'tracked', { GIT_INDEX_FILE: path.join(root, 'irrelevant') });
  const absent = fixture('empty');
  git(absent, 'init', '-q');
  fs.writeFileSync(path.join(absent, '.gitignore'), '.env.example\n');
  const absentReport = scan(absent);
  assert.equal(absentReport.envStatus, 'unignored');
  assert.equal(check(absentReport, 'gitignore'), false);
  passes++;
  fs.writeFileSync(path.join(absent, '.gitignore'), '.env\n');
  verifyEnv(absent, 'ignored');
  const prPaths = [
    'docs/PULL_REQUEST_TEMPLATE.md', 'pull_request_template.md',
    '.github/pull_request_template.md', '.github/PuLl_ReQuEsT_TeMpLaTe.md',
    'docs/PULL_REQUEST_TEMPLATE/fix.md', '.github/PULL_REQUEST_TEMPLATE/bug.md',
    'PULL_REQUEST_TEMPLATE/feature.md', null
  ];
  for (const [i, existing] of prPaths.entries()) {
    const dir = fixture('pr-' + i);
    const standard = path.join(dir, '.github/pull_request_template.md');
    const custom = existing && path.join(dir, existing);
    if (custom) {
      fs.mkdirSync(path.dirname(custom), { recursive: true });
      fs.writeFileSync(custom, 'team template');
    }
    const agents = path.join(dir, 'AGENTS.md');
    fs.writeFileSync(agents, 'Use pnpm test:smoke.');
    assert.equal(check(scan(dir), 'pr'), !!custom);
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = run(dir, process.execPath, [cli, 'init']);
      assert.equal(check(scan(dir), 'pr'), true);
      assert.equal(fs.readFileSync(agents, 'utf8'), 'Use pnpm test:smoke.');
      if (custom) {
        assert.equal(fs.readFileSync(custom, 'utf8'), 'team template');
        assert.ok(result.includes('existing PR template:'));
        if (custom.toLowerCase() !== standard.toLowerCase()) assert.ok(!fs.existsSync(standard));
        if (custom.toLowerCase() === standard.toLowerCase()) {
          assert.equal(fs.readdirSync(path.dirname(custom))
            .filter(name => name.toLowerCase() === 'pull_request_template.md').length, 1);
        }
      } else {
        assert.ok(fs.existsSync(standard));
      }
    }
    passes++;
  }
  const solo = fixture('solo');
  git(solo, 'init', '-q');
  fs.writeFileSync(path.join(solo, '.gitignore'), '.env\n');
  const codex = (...args) => run(solo, process.execPath, [cli, ...args, '--tools=codex']);
  codex('init');
  const result = JSON.parse(codex('--json'));
  assert.equal(result.possible, 85);
  assert.ok(result.score < 80);
  assert.equal(result.grade, 'REVIEW REQUIRED');
  assert.equal(result.branchProtection, 'unchecked');
  for (const file of ['CLAUDE.md', '.cursor', '.github/copilot-instructions.md']) {
    assert.ok(!fs.existsSync(path.join(solo, file)));
  }
  assert.ok(!result.checks.some(c => ['claude', 'cursor', 'copilot'].includes(c.id)));
  assert.match(codex(), /Setup coverage/);
  assert.throws(() => codex('--min', '80'), { status: 1 });
  assert.throws(() => run(solo, process.execPath, [cli, '--tools=typo']), { status: 2 });
  passes++;
  const linked = fixture('linked');
  fs.symlinkSync(solo, path.join(linked, 'docs'), 'junction');
  assert.throws(() => run(linked, process.execPath, [cli, 'init']), { status: 2 });
  assert.ok(!fs.existsSync(path.join(linked, 'AGENTS.md')));
  passes++;
  console.log(passes + ' community regression scenarios passed');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
