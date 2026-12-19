import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areas, distance, rangeLabel, samples, since } from '../src/model.ts';

test('each pair of industrial areas has a finite symmetric distance', () => {
  for (const from of areas) {
    for (const to of areas) {
      const value = distance(from, { area: to });
      assert.ok(Number.isFinite(value), from + ' to ' + to);
      assert.equal(value, distance(to, { area: from }));
      assert.ok(from === to ? value === 0 : value > 0);
    }
  }
});

test('distance labels keep sample offsets separate from area estimates', () => {
  const part = { area: 'MIHAN' };
  assert.equal(rangeLabel(distance('MIHAN', part)), 'Same area');
  const example = { ...part, km: 1.26 };
  assert.equal(rangeLabel(distance('MIHAN', example)), '~1.3 km');
  assert.equal(distance('Wadi', example), distance('Wadi', part) + 1.3);
});

test('the catalogue shows completed time units and tolerates clock skew', () => {
  const now = Date.UTC(2026, 0, 3);
  const age = (seconds) => since(now - seconds * 1000, now);
  for (const [seconds, expected] of [
    [-5, 'Just now'], [59, 'Just now'], [60, '1 min ago'], [3599, '59 min ago'],
    [3600, '1 hr ago'], [86399, '23 hr ago'], [86400, '1 d ago'], [172800, '2 d ago'],
  ]) {
    assert.equal(age(seconds), expected);
  }
});

test('all bundled examples have distinct IDs and no real contact or ownership data', () => {
  assert.equal(new Set(samples.map((p) => p.id)).size, samples.length);
  assert.deepEqual(new Set(samples.map((p) => p.kind)), new Set(['stock', 'request']));
  for (const p of samples) {
    assert.equal(p.demo, true, p.id);
    assert.match(p.id, /^sample-/);
    assert.ok(!p.mine && !p.contact && !p.replies.length);
    assert.ok(areas.includes(p.area));
  }
});
