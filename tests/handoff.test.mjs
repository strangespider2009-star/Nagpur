import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStock, suggestions } from '../src/model.ts';
import { listing, pilot } from './fixtures.mjs';

function offer(post, name = 'Shop') {
  return {
    action: 'reply',
    post,
    name,
    contact: name.toLowerCase() + '@example.org',
    message: 'Four units ready at ' + name,
  };
}

async function request(t) {
  const actors = pilot(t);
  const { ask, plant } = actors;
  await ask(plant, listing());
  const [post] = await ask(plant);
  return { ...actors, id: post.id };
}

test('each supplier sees only its own reply while the plant can compare both', async (t) => {
  const { ask, plant, shop, depot, visitor, id } = await request(t);
  await ask(shop, offer(id));
  await ask(depot, offer(id, 'Depot'));
  const [owner] = await ask(plant);
  assert.deepEqual(owner.replies.map((r) => r.name).sort(), ['Depot', 'Shop']);
  for (const [key, name] of [[shop, 'Shop'], [depot, 'Depot']]) {
    const [view] = await ask(key);
    assert.deepEqual(view.replies, owner.replies.filter((r) => r.name === name));
    assert.equal(view.contact, undefined);
  }
  assert.deepEqual((await ask(visitor))[0].replies, []);
});

test('selection shares the contact only with the winning supplier', async (t) => {
  const { ask, plant, shop, depot, visitor, id } = await request(t);
  await ask(shop, offer(id));
  await ask(depot, offer(id, 'Depot'));
  const [mine] = await ask(shop);
  const reply = mine.replies[0].id;
  await ask(plant, { action: 'accept', post: id, reply });
  assert.equal((await ask(shop))[0].contact, listing().contact);
  const [other] = await ask(depot);
  assert.equal(other.accepted, reply);
  assert.equal(other.contact, undefined);
  assert.deepEqual(other.replies.map((r) => r.contact), ['depot@example.org']);
  assert.deepEqual(await ask(visitor), []);
});

test('two requests from the same plant cannot exchange reply IDs', async (t) => {
  const { ask, plant, shop, id } = await request(t);
  await ask(plant, listing({ items: parseStock('Relay,R-5') }));
  const second = (await ask(plant)).find((p) => p.id !== id);
  await ask(shop, offer(id));
  const reply = (await ask(plant)).find((p) => p.id === id).replies[0].id;
  await ask(plant, { action: 'accept', post: second.id, reply }, 409);
  assert.ok((await ask(plant)).every((p) => p.accepted === null));
  await ask(plant, { action: 'accept', post: id, reply });
  assert.equal((await ask(plant)).find((p) => p.id === id).accepted, reply);
});

test('one buyer can reply to two lines and reserve just one of them', async (t) => {
  const { ask, shop, plant, visitor } = pilot(t);
  const items = parseStock('Ball valve,BV-2\nBall valve,BV-4');
  await ask(shop, listing({ kind: 'stock', items }));
  const [one, two] = await ask(plant);
  for (const post of [one, two]) {
    await ask(plant, { ...offer(post.id, 'Buyer'), message: 'Collect ' + post.code });
  }
  const rows = await ask(shop);
  for (const post of rows) {
    assert.deepEqual(post.replies.map((r) => r.message), ['Collect ' + post.code]);
  }
  const reply = rows.find((p) => p.id === one.id).replies[0].id;
  await ask(shop, { action: 'accept', post: one.id, reply });
  assert.deepEqual((await ask(visitor)).map((p) => p.id), [two.id]);
});

test('two concurrent choices have a single winner and a stale action response', async (t) => {
  const { ask, send, plant, shop, depot, id } = await request(t);
  await ask(shop, offer(id));
  await ask(depot, offer(id, 'Depot'));
  const replies = (await ask(plant))[0].replies;
  const results = await Promise.all(replies.map(({ id: reply }) =>
    send(plant, { body: JSON.stringify({ action: 'accept', post: id, reply }) }),
  ));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const winner = replies[results.findIndex((r) => r.ok)];
  assert.equal((await ask(plant))[0].accepted, winner.id);
  const views = await Promise.all([ask(shop), ask(depot)]);
  assert.equal(views.filter(([p]) => p.contact === listing().contact).length, 1);
});

test('closing with an unanswered offer keeps the reply but blocks acceptance', async (t) => {
  const { ask, plant, shop, visitor, id } = await request(t);
  await ask(shop, offer(id));
  const reply = (await ask(plant))[0].replies[0].id;
  await ask(plant, { action: 'close', post: id });
  await ask(plant, { action: 'accept', post: id, reply }, 409);
  const [history] = await ask(shop);
  assert.ok(history.closed);
  assert.equal(history.accepted, null);
  assert.equal(history.contact, undefined);
  assert.equal(history.replies[0].id, reply);
  assert.deepEqual(await ask(visitor), []);
});

test('unclaimed closures stay in owner history and resist delayed replies', async (t) => {
  const { ask, plant, shop, id } = await request(t);
  const close = { action: 'close', post: id };
  await ask(plant, close);
  const [post] = await ask(plant);
  assert.ok(post.closed >= post.created);
  await ask(plant, close, 409);
  await ask(shop, offer(id), 409);
  assert.deepEqual(await ask(plant), [post]);
  assert.deepEqual(await ask(shop), []);
});

test('the agreed offer remains in both histories after completion', async (t) => {
  const { ask, plant, shop, visitor, id } = await request(t);
  await ask(shop, offer(id));
  const [reply] = (await ask(plant))[0].replies;
  await ask(plant, { action: 'accept', post: id, reply: reply.id });
  await ask(plant, { action: 'close', post: id });
  const [owner] = await ask(plant);
  const [supplier] = await ask(shop);
  assert.ok(owner.closed);
  assert.equal(supplier.closed, owner.closed);
  for (const post of [owner, supplier]) {
    assert.equal(post.accepted, reply.id);
    assert.deepEqual(post.replies, [reply]);
  }
  assert.deepEqual(await ask(visitor), []);
});

test('a pickup request reserves the whole stock post with the supplier as owner', async (t) => {
  const { ask, plant, shop, visitor } = pilot(t);
  await ask(shop, listing({ kind: 'stock', company: 'Shop', contact: 'shop@example.org' }));
  const [stock] = await ask(plant);
  await ask(plant, { ...offer(stock.id, 'Plant'), message: 'Collect two tomorrow' });
  const [before] = await ask(shop);
  assert.equal(before.replies[0].contact, 'plant@example.org');
  assert.equal(before.quantity, 4);
  await ask(shop, { action: 'accept', post: stock.id, reply: before.replies[0].id });
  const [pickup] = await ask(plant);
  assert.equal(pickup.contact, 'shop@example.org');
  assert.equal(pickup.quantity, 4);
  assert.deepEqual(await ask(visitor), []);
  await ask(shop, { action: 'close', post: stock.id });
  assert.ok((await ask(plant))[0].closed);
});

test('a malformed post ID gets a form error and a missing UUID gets a conflict', async (t) => {
  const { ask, plant, shop, id } = await request(t);
  const absent = crypto.randomUUID();
  await ask(shop, offer('missing'), 400);
  await ask(shop, offer(absent), 409);
  await ask(plant, { action: 'close', post: absent }, 409);
  await ask(plant, { action: 'accept', post: id, reply: absent }, 409);
  const [post] = await ask(plant);
  assert.deepEqual(post.replies, []);
  assert.equal(post.closed, null);
  assert.equal(post.accepted, null);
});

test('a supplier can correct an incomplete offer and send a valid reply', async (t) => {
  const { ask, plant, shop, id } = await request(t);
  for (const [key, value] of [
    ['message', '  '], ['message', 'x'.repeat(501)], ['name', 'A'], ['contact', 'invalid'],
  ]) {
    const result = await ask(shop, { ...offer(id), [key]: value }, 400);
    assert.ok(result.error);
  }
  await ask(shop, { ...offer(id), message: '  Ready after 3 pm  ' });
  const [post] = await ask(plant);
  assert.deepEqual(post.replies.map((r) => r.message), ['Ready after 3 pm']);
});

test('only external, available stock appears as a candidate for the factory', async (t) => {
  const { ask, plant, shop, id } = await request(t);
  const items = parseStock('Sealed bearing,6205 2RS,5\nOpen bearing,6205,7');
  await ask(shop, listing({ kind: 'stock', company: 'Shop', items }));
  await ask(plant, listing({ kind: 'stock' }));
  const feed = await ask(plant);
  const need = feed.find((p) => p.id === id);
  const matches = suggestions(need, feed);
  assert.deepEqual(matches.map((p) => p.code), ['6205 2RS']);
  assert.equal(matches[0].company, 'Shop');
  assert.equal(matches[0].contact, undefined);
  await ask(shop, { action: 'close', post: matches[0].id });
  assert.deepEqual(suggestions(need, await ask(plant)), []);
});
