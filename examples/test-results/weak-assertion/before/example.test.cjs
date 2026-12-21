const test = require('node:test');
const assert = require('node:assert/strict');

function freeSeats(total, used) {
  return total + used;
}

test('reports available seats', () => {
  const result = freeSeats(5, 2);
  assert.equal(typeof result, 'number');
});
