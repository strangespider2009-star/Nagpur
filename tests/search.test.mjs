import { test } from 'node:test';
import assert from 'node:assert/strict';
import { match } from '../src/model.ts';

const sensor = {
  name: 'Threaded proximity switch',
  code: 'LJ18A3-8-Z/BX',
  company: 'Orbit Controls',
  area: 'Hingna MIDC',
  category: 'Sensors',
  details: '8 mm sensing range · Body 18 × 70 mm · NPN',
};

test('model lookup tolerates case, spaces and separators without dropping digits', () => {
  for (const query of ['lj18a3 8 z bx', 'LJ18A38ZBX', ' LJ-18-A3/8 Z-BX ']) {
    assert.ok(match(sensor, query), query);
  }
  assert.equal(match(sensor, 'LJ18A3-4-Z/BX'), false);
});
