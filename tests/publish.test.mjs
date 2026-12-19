import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listing, pilot } from './fixtures.mjs';

test('per-workspace results and validation errors carry private cache headers', async (t) => {
  const { plant, send } = pilot(t);
  const write = await send(plant, { body: JSON.stringify(listing()) });
  const read = await send(plant);
  const error = await send(plant, { body: '{}' });
  assert.deepEqual([write.status, read.status, error.status], [200, 200, 400]);
  for (const response of [write, read, error]) {
    assert.match(response.headers.get('Content-Type'), /^application\/json/);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  }
  assert.deepEqual(await write.json(), { ok: true });
  assert.equal((await read.json()).length, 1);
});

test('a missing or incomplete workspace key blocks reads and writes', async (t) => {
  const { plant, ask } = pilot(t);
  for (const key of [undefined, plant.slice(1), 'invalid-browser-key']) {
    assert.match((await ask(key, undefined, 401)).error, /workspace key/i);
    await ask(key, listing(), 401);
  }
  assert.deepEqual(await ask(plant), []);
});

test('unsupported methods produce a method error with no state change', async (t) => {
  const { plant, ask, send } = pilot(t);
  await ask(plant, listing());
  const before = await ask(plant);
  const response = await send(plant, { method: 'PUT', body: JSON.stringify(listing()) });
  assert.equal(response.status, 405);
  assert.match((await response.json()).error, /method/i);
  assert.deepEqual(await ask(plant), before);
});

test('unreadable and unrecognised actions fail without inserting a partial post', async (t) => {
  const { plant, send, ask } = pilot(t);
  for (const body of ['', '{"action":', 'null', '[]', '{"action":"reserve"}']) {
    const response = await send(plant, { body });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).error);
  }
  assert.deepEqual(await ask(plant), []);
});

test('a valid action at the text limit succeeds and one extra character fails', async (t) => {
  const { plant, send, ask } = pilot(t);
  const body = JSON.stringify(listing()).padEnd(50000);
  assert.equal((await send(plant, { body })).status, 200);
  const extra = await send(plant, { body: body + ' ' });
  assert.equal(extra.status, 413);
  assert.match((await extra.json()).error, /fewer rows/);
  assert.equal((await ask(plant)).length, 1);
});

test('invalid board, location and item choices return form errors', async (t) => {
  const { plant, ask } = pilot(t);
  for (const change of [{ kind: 'auction' }, { area: 'Unknown' }]) {
    await ask(plant, listing(change), 400);
  }
  const [part] = listing().items;
  for (const key of ['category', 'condition', 'urgency']) {
    const error = await ask(plant, listing({ items: [{ ...part, [key]: 'Unknown' }] }), 400);
    assert.ok(error.error.includes(key));
  }
  assert.deepEqual(await ask(plant), []);
});

test('business phones keep their formatting after validation', async (t) => {
  const { plant, ask } = pilot(t);
  for (const contact of ['123456', '1'.repeat(16), '123-ABC-4567', '@example.org']) {
    const result = await ask(plant, listing({ contact }), 400);
    assert.match(result.error, /email or phone/);
  }
  const phone = '+91 00000-00000';
  await ask(plant, listing({ contact: '  ' + phone + '  ' }));
  assert.deepEqual((await ask(plant)).map((p) => p.contact), [phone]);
});

test('only positive whole numeric quantities up to 99999 can be published', async (t) => {
  const { plant, ask } = pilot(t);
  const [part] = listing().items;
  const order = (quantity) => listing({ items: [{ ...part, quantity }] });
  for (const qty of [0, -1, 0.5, '2', null, 100000]) {
    assert.match((await ask(plant, order(qty), 400)).error, /quantity/);
  }
  await ask(plant, order(1));
  await ask(plant, order(99999));
  assert.deepEqual((await ask(plant)).map((p) => p.quantity).sort((a, b) => a - b), [1, 99999]);
});

test('a bad middle row prevents the entire batch while earlier stock survives', async (t) => {
  const { plant, ask } = pilot(t);
  await ask(plant, listing());
  const before = await ask(plant);
  const [part] = listing().items;
  const items = [part, { ...part, details: 'x'.repeat(501) }, { ...part, code: 'ZZ' }];
  const result = await ask(plant, listing({ kind: 'stock', items }), 400);
  assert.match(result.error, /details/);
  assert.deepEqual(await ask(plant), before);
});

test('the API applies the batch limit and creates an independent post per part', async (t) => {
  const { shop, ask } = pilot(t);
  const [part] = listing().items;
  const items = Array.from({ length: 25 }, (_, i) => ({ ...part, code: 'P-' + i }));
  for (const invalid of [[], [...items, part]]) {
    await ask(shop, listing({ kind: 'stock', items: invalid }), 400);
  }
  await ask(shop, listing({ kind: 'stock', items }));
  const posts = await ask(shop);
  assert.equal(posts.length, 25);
  assert.equal(new Set(posts.map((p) => p.id)).size, 25);
  assert.deepEqual(posts.map((p) => p.code).sort(), items.map((p) => p.code).sort());
  assert.ok(posts.every((p) => p.kind === 'stock' && p.mine));
});

test('publication trims boundary whitespace and keeps internal notation', async (t) => {
  const { plant, ask } = pilot(t);
  const [part] = listing().items;
  const items = [{ ...part, name: '  Ball bearing ', details: '  25 × 52 mm ', code: '  00-2RS ' }];
  await ask(plant, listing({ company: ' Pilot Plant  ', contact: ' plant@example.org ', items }));
  const [post] = await ask(plant);
  assert.equal(post.name, 'Ball bearing');
  assert.equal(post.code, '00-2RS');
  assert.equal(post.details, '25 × 52 mm');
  assert.equal(post.company, 'Pilot Plant');
  assert.equal(post.contact, 'plant@example.org');
});

test('server assigns the identity and initial state even for a reused draft', async (t) => {
  const { plant, shop, ask } = pilot(t);
  const [part] = listing().items;
  const draft = { ...part, id: 'old', created: 1, closed: 2, accepted: 'old', replies: ['old'] };
  await ask(plant, listing({ items: [draft], mine: false, owner: shop }));
  const [post] = await ask(plant);
  assert.notEqual(post.id, draft.id);
  assert.ok(post.created > draft.created);
  assert.equal(post.mine, true);
  assert.equal(post.closed, null);
  assert.equal(post.accepted, null);
  assert.deepEqual(post.replies, []);
  assert.equal((await ask(shop))[0].mine, false);
});

test('an observer sees the same listing without contact or internal owner data', async (t) => {
  const { plant, visitor, ask } = pilot(t);
  await ask(plant, listing());
  const [{ contact, mine, ...shared }] = await ask(plant);
  assert.equal(contact, listing().contact);
  assert.equal(mine, true);
  assert.ok(!Object.hasOwn(shared, 'owner'));
  const board = await ask(visitor);
  assert.deepEqual(board, [{ ...shared, mine: false }]);
  assert.ok(!JSON.stringify(board).includes(plant));
});

test('an account sees its own post across devices while guest activity remains separate', async (t) => {
  const { plant, shop, ask } = pilot(t);
  const account = 'pilot-operator';
  await ask(plant, listing(), 200, account);
  const [sameAccount] = await ask(shop, undefined, 200, account);
  assert.equal(sameAccount.mine, true);
  assert.equal(sameAccount.contact, listing().contact);
  for (const identity of [undefined, 'another-operator']) {
    const [other] = await ask(plant, undefined, 200, identity);
    assert.equal(other.mine, false);
    assert.equal(other.contact, undefined);
  }
});
