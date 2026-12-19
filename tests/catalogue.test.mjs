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
