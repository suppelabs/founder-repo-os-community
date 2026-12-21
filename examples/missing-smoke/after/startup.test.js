const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

test('local app starts', async t => {
  const app = http.createServer((req, res) => res.end('ready'));
  await new Promise((ok, fail) => app.once('error', fail).listen(0, '127.0.0.1', ok));
  t.after(() => app.close());
  const response = await fetch('http://127.0.0.1:' + app.address().port);
  assert.equal(await response.text(), 'ready');
});
