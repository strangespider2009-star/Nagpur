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

test('the homepage preloads the same assets rendered by the brand and hero', () => {
  const source = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  const html = source('index.html');
  const component = source('src/Exchange.tsx');
  const css = source('src/styles.css');
  const links = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => tag);
  function findLink(selector) {
    const tag = links.find((link) => link.includes(selector));
    assert.ok(tag, selector);
    const path = tag.match(/href="(\/[^"]+)"/)?.[1];
    assert.ok(path, 'Expected a local resource in ' + tag);
    return path;
  }

  const hero = findLink('as="image"');
  assert.ok(component.includes('src="' + hero + '"'));
  verifyWebP(hero);
  const font = findLink('as="font"');
  assert.ok(css.includes(font));
  assert.equal(asset(font).toString('ascii', 0, 4), 'wOF2');
  const icon = findLink('rel="icon"');
  assert.ok(component.includes('src="' + icon + '"'));
  assert.match(asset(icon).toString('utf8'), /<svg\b/);
});
