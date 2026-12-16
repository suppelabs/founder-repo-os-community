'use strict';
// Build disposable repositories. Never run commands from the example manifests.
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const kit = path.resolve(__dirname, '../bin/check.js');
const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'founder-examples-'));
const pairs = [
  ['Node', 'npm run smoke', 'npm test', 'package.json', JSON.stringify({scripts:{test:'node --test', build:'echo build', lint:'echo lint'}})],
  ['Python', 'pytest missing.py', 'pytest test_cart.py', 'test_cart.py', 'def test_empty_cart():\n    assert sum([]) == 0\n'],
  ['Go', 'go test missing_test.go', 'go test cart_test.go', 'cart_test.go', 'package cart\nimport "testing"\nfunc TestEmpty(t *testing.T) { if len([]int{}) != 0 { t.Fail() } }\n']
];
try {
  for (const [label, before, after, file, content] of pairs) {
    const cwd = path.join(root,label);
    fs.mkdirSync(cwd);
    const run = (...args) => execFileSync(process.execPath,[kit,...args],{cwd,encoding:'utf8'});
    execFileSync('git',['init','-q'],{cwd});
    const write = (name, value) => fs.writeFileSync(path.join(cwd,name),value);
    write('.gitignore','.env\n');
    write('README.md', '# Cart review\nThis sample checks an empty cart before checkout. Review the proposed change on a feature branch. Include a test result and ask a maintainer to review it before merging.\n');
    write(file,content);
    run('init');
    const review = command => {
      write('AGENTS.md', 'Use this repository to review proposed changes. Document the expected result and the exact command, include failure details and ask the maintainer to approve before merging any changes to the main branch.\nTest command: '+command);
      const r = JSON.parse(run('--json'));
      return [r.audit.find(x=>x.id==='agent-commands').status,r.score];
    };
    const [a,low] = review(before), [b,high] = review(after);
    assert.deepEqual([a,b],['fail','pass']);
    console.log(label+' | '+before+' ('+low+') → '+after+' ('+high+')');
    if (process.argv.includes('--export')) {
      run('--refresh-badge','--card=card.svg');
      for (const name of ['card.svg','founder-repo-check.svg'])
        fs.copyFileSync(path.join(cwd,name),label+'-'+name,fs.constants.COPYFILE_EXCL);
    }
  }
} finally {fs.rmSync(root,{recursive:true,force:true});}
