import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { database } from '../database.mjs';

function scratchFile() {
  const dir = mkdtempSync(join(tmpdir(), 'sparegrid-'));
  return { dir, path: join(dir, 'nested', 'pilot.sqlite') };
}

function openStore(t, path = ':memory:') {
  const db = database(path);
  t.after(() => db.close());
  return db;
}

function insert(id, time = 1, note = '') {
  return [
    'INSERT INTO posts (id, owner, kind, body, contact, created) VALUES (?,?,?,?,?,?)',
    id, 'supplier', 'stock', JSON.stringify({ note }), 'store@example.org', time,
  ];
}

test('reopening a nested database keeps the stock and original schema', async () => {
  const { dir, path } = scratchFile();
  try {
    const first = database(path);
    try {
      await first.write([insert('bushing')]);
    } finally {
      first.close();
    }
    const reopened = database(path);
    try {
      const [row] = await reopened.read(['SELECT id, accepted, closed FROM posts']);
      assert.equal(row.id, 'bushing');
      assert.equal(row.accepted, null);
      assert.equal(row.closed, null);
      assert.deepEqual(await reopened.read(['SELECT * FROM replies']), []);
    } finally {
      reopened.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('separate in-memory databases do not leak listings into each other', async (t) => {
  const left = openStore(t);
  const right = openStore(t);
  await left.write([insert('motor')]);
  assert.equal((await left.read(['SELECT id FROM posts'])).length, 1);
  assert.deepEqual(await right.read(['SELECT id FROM posts']), []);
  await right.write([insert('motor')]);
});

test('row counts distinguish new work from an already closed post', async (t) => {
  const db = openStore(t);
  assert.equal(await db.write([insert('one'), insert('two')]), 2);
  const close = ['UPDATE posts SET closed=? WHERE id=? AND closed IS NULL', 10, 'two'];
  assert.equal(await db.write([close]), 1);
  assert.equal(await db.write([close]), 0);
  assert.equal((await db.read(['SELECT id FROM posts WHERE closed IS NULL']))[0].id, 'one');
});
