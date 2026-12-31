import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quote } from './cart.mjs';

test('one item', () => assert.equal(quote([{ priceCents: 25, quantity: 1 }]), 25));
test('empty basket', () => assert.equal(quote([]), 0));
test('multiply by quantity', () => assert.equal(quote([{ priceCents: 25, quantity: 3 }]), 75));
