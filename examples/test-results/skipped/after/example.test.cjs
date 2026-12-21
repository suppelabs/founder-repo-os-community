const test = require('node:test');
const assert = require('node:assert/strict');

test('normalizes a project label', () => {
  assert.equal(' Demo '.trim().toLowerCase(), 'demo');
});
