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

test('dimensions accept both the multiplication sign and a typed x', () => {
  for (const query of ['18 x 70 mm', '18×70', '18X70MM']) {
    assert.ok(match(sensor, query), query);
  }
  assert.equal(match(sensor, '18x75'), false);
});

test('terms can occur in different fields, in any order, but all are required', () => {
  assert.ok(match(sensor, 'Hingna switch Orbit NPN'));
  assert.ok(match(sensor, 'npn orbit switch hingna'));
  assert.equal(match(sensor, 'Hingna switch Orbit PNP'), false);
  assert.equal(match(sensor, 'Wadi switch Orbit NPN'), false);
});

test('plural searches find a single named part outside the fixed categories', () => {
  const spare = { ...sensor, name: 'Pump gasket', code: '', category: 'Other', details: '' };
  assert.ok(match(spare, 'gaskets'));
  assert.ok(match(spare, 'pump gaskets'));
  assert.equal(match(spare, 'pump housings'), false);
});

test('a Devanagari query finds the named supplier, not every record', () => {
  const supplier = { ...sensor, company: 'नागपूर उद्योग' };
  assert.ok(match(supplier, '  उद्योग  '));
  assert.equal(match(sensor, 'उद्योग'), false);
});

test('a private message or contact is not a public search term', () => {
  const listing = {
    ...sensor,
    contact: 'dispatch@example.org',
    replies: [{ message: 'Collect at the canteen', contact: 'desk@example.org' }],
  };
  for (const query of ['dispatch', 'example.org', 'canteen', 'desk']) {
    assert.equal(match(listing, query), false, query);
  }
  assert.ok(match(listing, 'Orbit'));
});

test('each homepage shortcut finds stock even without live supplier records', async () => {
  const { samples } = await import('../src/model.ts');
  for (const [query, expected] of [
    ['6205-2RS', 'Bearings'],
    ['Proximity sensor', 'Sensors'],
    ['V-belt', 'Belts'],
    ['Ball valve', 'Valves'],
  ]) {
    const hits = samples.filter((p) => p.kind === 'stock' && match(p, query));
    assert.ok(hits.some((p) => p.category === expected), query);
  }
});
