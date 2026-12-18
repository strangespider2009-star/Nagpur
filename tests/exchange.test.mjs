import { test } from 'node:test';
import assert from 'node:assert/strict';
import { database } from '../database.mjs';
import { exchange } from '../src/service.ts';
import { match, parseStock, samples, suggestions } from '../src/model.ts';

test('search normalizes part numbers and dimensions', () => {
  for (const query of ['6205 2rs', '62052RS', '25x52', 'ball bearing', 'Hingna'])
    assert.ok(match(samples[0], query));
  assert.equal(match(samples[0], '6204'), false);
});
test('import handles partial paper records, quoted CSV and tabular stock', () => {
  assert.equal(parseStock('6205-2RS')[0].category, 'Bearings');
  assert.equal(parseStock('Qty,Name,SKU\n4,"Valve, brass",BV-12')[0].quantity, 4);
  assert.equal(parseStock('Sensor\tM18\t3')[0].code, 'M18');
  assert.throws(() => parseStock('Bearing,A,-2'));
  assert.throws(() => parseStock('Name,SKU,Qty'));
});
test('private response, selection, authorization and handoff', async (t) => {
  const db = database(':memory:');
  t.after(() => db.close());
  const [alice, bob, other] = [1, 2, 3].map(() => crypto.randomUUID());
  const ask = async (key, data, status = 200) => {
    const res = await exchange(
      new Request('http://localhost/api/exchange', {
        method: data ? 'POST' : 'GET',
        headers: { 'X-Workspace-Key': key },
        body: JSON.stringify(data),
      }),
      db,
    );
    assert.equal(res.status, status);
    return res.json();
  };
  const post = {
    action: 'publish',
    company: 'Plant A',
    contact: 'a@example.org',
    area: 'MIHAN',
    kind: 'request',
    items: parseStock('6205-2RS'),
  };
  await ask('', undefined, 401);
  await ask(alice, { ...post, contact: 'bad' }, 400);
  await ask(alice, post);
  const [p] = await ask(bob);
  assert.equal(p.contact, undefined);
  assert.equal(p.mine, false);
  const reply = {
    action: 'reply',
    name: 'Plant B',
    contact: 'b@example.org',
    message: 'Ready today',
    post: p.id,
  };
  await ask(alice, reply, 409);
  await ask(bob, reply);
  await ask(bob, reply, 409);
  assert.deepEqual((await ask(other))[0].replies, []);
  const offer = (await ask(alice))[0].replies[0];
  assert.equal(offer.contact, reply.contact);
  const accept = { action: 'accept', post: p.id, reply: offer.id };
  await ask(other, accept, 409);
  await ask(alice, accept);
  assert.equal((await ask(bob))[0].contact, post.contact);
  assert.deepEqual(await ask(other), []);
  await ask(other, reply, 409);
  const close = { action: 'close', post: p.id };
  await ask(bob, close, 409);
  await ask(alice, close);
  assert.ok((await ask(bob))[0].closed);
});

test('request suggestions compare exact codes and exclude unsuitable sources', () => {
  const need = {
    ...samples[0],
    mine: true,
    kind: 'request',
    demo: false,
    quantity: 3,
    code: '6205 2rs',
  };
  const supply = { ...samples[0], demo: false };
  const distant = { ...supply, area: 'MIHAN' };
  const alternatives = [
    distant,
    samples[0],
    supply,
    { ...supply, mine: true },
    { ...supply, closed: 1 },
    { ...supply, accepted: 'matched' },
    { ...supply, quantity: 1 },
    { ...supply, code: '6205-ZZ' },
  ];
  assert.deepEqual(suggestions(need, alternatives), [supply, distant]);
  assert.deepEqual(suggestions({ ...need, closed: 1 }, alternatives), []);
  assert.deepEqual(suggestions({ ...need, mine: false }, alternatives), []);
});
