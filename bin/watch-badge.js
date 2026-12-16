'use strict';
// Foreground only. Run the installed checker, never a project-defined script.
const {execFileSync} = require('node:child_process');
const checker = require('node:path').join(__dirname, 'check.js');
function refresh() {
  try {
    const summary = execFileSync(process.execPath,[checker,'--refresh-badge','--share'],
      {timeout:20000, encoding:'utf8',stdio:['ignore','pipe','pipe']});
    process.stdout.write(summary);
  } catch {
    console.error('Badge refresh stopped. Run the check with --refresh-badge to review the error.');
    process.exitCode = 1;
    return;
  }
  setTimeout(refresh,30000);
}
refresh();
