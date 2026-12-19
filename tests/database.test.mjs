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

test('a duplicate row rolls back the whole batch without losing earlier transactions', async (t) => {
  const db = openStore(t);
  await db.write([insert('old')]);
  await assert.rejects(db.write([insert('new'), insert('old')]), /UNIQUE constraint/);
  const ids = async () => (await db.read(['SELECT id FROM posts ORDER BY id'])).map((r) => r.id);
  assert.deepEqual(await ids(), ['old']);
  await db.write([insert('new')]);
  assert.deepEqual(await ids(), ['new', 'old']);
});

test('a reply must reference an existing post, including within a batch', async (t) => {
  const db = openStore(t);
  const reply = [
    'INSERT INTO replies (id, post, owner, body, contact, created) VALUES (?,?,?,?,?,?)',
    'answer', 'part', 'buyer', '{}', 'buyer@example.org', 2,
  ];
  await assert.rejects(db.write([reply]), /FOREIGN KEY/);
  assert.equal(await db.write([insert('part'), reply]), 2);
  assert.deepEqual(await db.read(['PRAGMA foreign_key_check']), []);
});

test('bound values preserve exact notes and distinguish similar SKUs', async (t) => {
  const db = openStore(t);
  const note = 'नागपूर · 25 × 52 mm · 1" shaft · supplier’s stock';
  await db.write([insert('M-01', 1, note), insert('M-1', 2, 'Short sleeve')]);
  const rows = await db.read(['SELECT body FROM posts WHERE id=?', 'M-01']);
  assert.equal(rows.length, 1);
  assert.deepEqual(JSON.parse(rows[0].body), { note });
});

test('a second connection sees both the listing and its later closure', async () => {
  const { dir, path } = scratchFile();
  const connections = [];
  try {
    const db = database(path);
    connections.push(db);
    const reader = database(path);
    connections.push(reader);
    const open = () => reader.read(['SELECT id FROM posts WHERE closed IS NULL']);
    assert.deepEqual(await open(), []);
    await db.write([insert('coupling')]);
    assert.equal((await open())[0].id, 'coupling');
    await db.write([['UPDATE posts SET closed=? WHERE id=?', 3, 'coupling']]);
    assert.deepEqual(await open(), []);
  } finally {
    for (const db of connections) db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
