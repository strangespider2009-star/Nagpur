import { test } from 'node:test';
import assert from 'node:assert/strict';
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
