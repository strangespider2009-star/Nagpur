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

test('a code in the name column can match a structured part number', () => {
  const handwrittenNeed = { ...need, code: '', name: '62052rs' };
  const handwrittenStock = { ...stock, code: '', name: '6205 / 2RS' };
  assert.deepEqual(suggestions(handwrittenNeed, [stock]), [stock]);
  assert.deepEqual(suggestions(need, [handwrittenStock]), [handwrittenStock]);
});

test('name-only matches ignore separators but not missing words or very short names', () => {
  const named = { ...stock, code: '', name: 'DRIVE-BEARING' };
  const vague = { ...named, name: 'Bearing' };
  assert.deepEqual(suggestions(need, [named, vague]), [named]);
  const short = { ...named, name: 'Kit' };
  assert.deepEqual(suggestions({ ...need, name: 'Kit', code: '' }, [short]), []);
});

test('two partial lots are not represented as one immediately available supply', () => {
  const partial = [{ ...stock, quantity: 2 }, { ...stock, quantity: 3 }];
  const extra = { ...stock, quantity: 6 };
  assert.deepEqual(suggestions(need, partial), []);
  assert.deepEqual(suggestions(need, [...partial, stock, extra]), [stock, extra]);
});

test('the matching panel is unavailable to bystanders and after reservation', () => {
  for (const change of [{ mine: false }, { accepted: 'accepted-id' }, { closed: 10 }, { kind: 'stock' }]) {
    assert.deepEqual(suggestions({ ...need, ...change }, [stock]), []);
  }
  assert.deepEqual(suggestions(need, [{ ...stock, kind: 'request' }]), []);
});

test('the request location determines ranking without mutating the shared feed', () => {
  const local = { ...stock, area: 'MIHAN' };
  const feed = Object.freeze([stock, local]);
  assert.deepEqual(suggestions(need, feed), [local, stock]);
  assert.deepEqual(suggestions({ ...need, area: 'Wadi' }, feed), [stock, local]);
  assert.equal(feed[0], stock);
});

test('an earlier suggestion disappears as soon as another buyer reserves it', () => {
  const alternate = { ...stock, area: 'Butibori MIDC' };
  const nearby = { ...stock, area: 'MIHAN' };
  assert.deepEqual(suggestions(need, [nearby, alternate]), [nearby, alternate]);
  const reserved = { ...nearby, accepted: 'reply-id' };
  assert.deepEqual(suggestions(need, [reserved, alternate]), [alternate]);
  assert.deepEqual(suggestions(need, [{ ...reserved, closed: 42 }]), []);
});
