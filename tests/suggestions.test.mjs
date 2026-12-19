import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestions } from '../src/model.ts';

const need = {
  kind: 'request', mine: true, area: 'MIHAN', quantity: 5,
  name: 'Drive bearing', code: '6205-2RS',
};
const stock = {
  kind: 'stock', mine: false, area: 'Wadi', quantity: 5,
  name: 'Sealed ball bearing', code: '6205 2rs',
};

test('a matching part code is sufficient but a conflicting suffix rules a listing out', () => {
  const different = { ...stock, name: need.name, code: '6205-ZZ' };
  const prefix = { ...stock, name: need.name, code: '6205' };
  assert.deepEqual(suggestions(need, [prefix, different, stock]), [stock]);
});
