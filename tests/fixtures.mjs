import assert from 'node:assert/strict';
import { database } from '../database.mjs';
import { parseStock } from '../src/model.ts';
import { exchange } from '../src/service.ts';

export function listing(fields = {}) {
  return {
    action: 'publish',
    kind: 'request',
    items: parseStock('Bearing,6205-2RS,4,Double seal'),
    company: 'Pilot Plant',
    area: 'MIHAN',
    contact: 'plant@example.org',
    ...fields,
  };
}

// Every scenario starts with its own exchange and four distinct browser profiles.
export function pilot(t) {
  const db = database(':memory:');
  t.after(() => db.close());
  const [plant, shop, depot, visitor] = Array.from({ length: 4 }, () => crypto.randomUUID());

  function send(key, { body, method = body === undefined ? 'GET' : 'POST', account } = {}) {
    const headers = new Headers();
    if (key) headers.set('X-Workspace-Key', key);
    if (body !== undefined) headers.set('Content-Type', 'application/json');
    const request = new Request('http://localhost/api/exchange', { method, headers, body });
    return exchange(request, db, account);
  }

  async function ask(key, action, status = 200, account) {
    const response = await send(key, { body: JSON.stringify(action), account });
    const result = await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    return result;
  }

  return { plant, shop, depot, visitor, send, ask };
}
