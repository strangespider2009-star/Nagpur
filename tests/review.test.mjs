import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

function check(args, input = '') {
  return spawnSync(process.execPath, ['scripts/review-stock.mjs', ...args], {
    cwd: root,
    encoding: 'utf8',
    input,
  });
}

test('preview reports the same names and units as the CSV template', () => {
  const run = check(['examples/stock.csv']);
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.rows, 3);
  assert.equal(report.totalUnits, 9);
  assert.deepEqual(report.items.map((part) => part.name), [
    'Deep groove bearing', 'Ball valve, brass', 'M18 proximity sensor',
  ]);
});

test('a missing input file sets a failure status without a report', () => {
  const run = check(['examples/no-such-template.csv']);
  assert.equal(run.status, 1);
  assert.equal(run.stdout, '');
  assert.ok(run.stderr.includes('no-such-template.csv'));
});
