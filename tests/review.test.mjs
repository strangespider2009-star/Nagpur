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

test('tabular rows can arrive on standard input', () => {
  const run = check(['-'], 'Qty\tName\tSKU\n3\tRoller chain\t08B-1');
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.totalUnits, 3);
  assert.equal(report.items[0].code, '08B-1');
});

test('validation errors keep the line number and leave stdout empty', () => {
  const run = check(['-'], 'Name,Qty\nValve,3\nBelt,-1');
  assert.equal(run.status, 1);
  assert.match(run.stderr, /line 3/);
  assert.equal(run.stdout, '');
});

test('file size checks count bytes even for multilingual descriptions', () => {
  const source = 'Bearing,6205,2,मिमी';
  const atLimit = source + ' '.repeat(100000 - Buffer.byteLength(source));
  const valid = check(['-'], atLimit);
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(JSON.parse(valid.stdout).items[0].details, 'मिमी');
  const tooLarge = check(['-'], atLimit + ' ');
  assert.equal(tooLarge.status, 1);
  assert.match(tooLarge.stderr, /100,000 bytes/);
  assert.equal(tooLarge.stdout, '');
});

test('the checker links duplicates to the first matching item without dropping lots', () => {
  const run = check(['-'], 'Bearing,A 01,1\nBearing,a01,3\nBearing,A01-Z,2\nBearing,A01,6');
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.rows, 4);
  assert.equal(report.totalUnits, 12);
  assert.deepEqual(report.warnings, [
    { item: 2, reason: 'repeated-code', firstItem: 1 },
    { item: 4, reason: 'repeated-code', firstItem: 1 },
  ]);
  assert.equal(report.items[0].code, 'A 01');
});

test('review warnings use item numbers independent of the optional header', () => {
  const run = check(['-'], 'Name,Code\nBearing,\nSpacer,\nSpindle,SP-7');
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout).warnings, [
    { item: 1, reason: 'missing-code' },
    { item: 2, reason: 'check-category' },
    { item: 2, reason: 'missing-code' },
    { item: 3, reason: 'check-category' },
  ]);
});

test('help exits cleanly and invalid argument counts give the usage text', () => {
  const help = check(['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /standard input/);
  assert.match(help.stdout, /JSON/);
  for (const args of [[], ['first.csv', 'second.csv']]) {
    const run = check(args);
    assert.equal(run.status, 2);
    assert.equal(run.stdout, '');
    assert.match(run.stderr, /review-stock.mjs/);
  }
});
