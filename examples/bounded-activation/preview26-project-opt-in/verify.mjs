import { quote } from './cart.mjs';
import assert from 'node:assert/strict';
const cases = [
  ['empty', [], 0],
  ['one', [{ priceCents: 25, quantity: 1 }], 25],
  ['quantity', [{ priceCents: 25, quantity: 3 }], 75],
  ['multiple', [{ priceCents: 25, quantity: 3 }, { priceCents: 40, quantity: 2 }], 155],
  ['zero-price', [{ priceCents: 0, quantity: 9 }, { priceCents: 4, quantity: 3 }], 12],
];
for (const [name, items, expected] of cases) {
  assert.equal(quote(items), expected, name);
  console.log('PASS', name);
}
