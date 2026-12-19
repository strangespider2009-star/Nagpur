import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { categories, picture } from '../src/model.ts';

function asset(path) {
  return readFileSync(new URL('../public' + path, import.meta.url));
}

function verifyWebP(path) {
  const file = asset(path);
  assert.equal(file.toString('ascii', 0, 4), 'RIFF', path);
  assert.equal(file.toString('ascii', 8, 12), 'WEBP', path);
  assert.equal(file.readUInt32LE(4) + 8, file.length, 'Incomplete image ' + path);
}

test('each illustrated category points to a distinct local product image', () => {
  const files = new Set();
  for (const category of categories) {
    const path = picture(category);
    if (category === 'Other') {
      assert.equal(path, '');
      continue;
    }
    assert.match(path, /^\/parts\/\d+\.webp$/);
    assert.ok(!files.has(path), category);
    files.add(path);
    verifyWebP(path);
  }
});
