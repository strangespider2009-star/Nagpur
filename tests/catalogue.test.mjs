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
