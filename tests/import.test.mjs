import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStock } from '../src/model.ts';

function example(file) {
  return parseStock(readFileSync(new URL('../examples/' + file, import.meta.url), 'utf8'));
}

test('the stock template round-trips through the supplier importer', () => {
  const parts = example('stock.csv');
  assert.equal(parts.length, 3);
  assert.deepEqual(parts.map((p) => [p.name, p.code, p.quantity]), [
    ['Deep groove bearing', '6205-2RS', 6],
    ['Ball valve, brass', 'BV-25', 2],
    ['M18 proximity sensor', '', 1],
  ]);
  assert.equal(parts[0].details, 'Double seal');
});

test('pasted spreadsheet headings select fields independently of column order', () => {
  const [chain, motor] = example('storeroom.tsv');
  assert.deepEqual([chain.name, chain.code, chain.quantity], ['Roller chain', '08B-1', 4]);
  assert.equal(chain.details, 'Single strand, 1 metre');
  assert.equal(motor.category, 'Motors');
  assert.equal(motor.quantity, 2);
});

test('one part per line yields one unit with no claim about condition', () => {
  const parts = example('paper-list.txt');
  assert.deepEqual(parts.map((p) => p.category), ['Bearings', 'Belts', 'Other']);
  for (const p of parts) {
    assert.equal(p.quantity, 1);
    assert.equal(p.condition, 'Unspecified');
    assert.equal(p.code, '');
  }
});

test('spreadsheet exports tolerate BOM, CRLF and empty rows', () => {
  const csv = '\uFEFFName,Model,Qty\r\n  Motor  , M-01 , 4\r\n \r\n Belt , B-22 ,2\r\n';
  const parts = parseStock(csv);
  assert.deepEqual(parts.map((p) => [p.name, p.code]), [['Motor', 'M-01'], ['Belt', 'B-22']]);
  assert.equal(parts[0].quantity, 4);
});

test('delimiters and doubled quotes in a specification stay in one field', () => {
  const [part] = parseStock('Ball valve,BV-25,3,"1"" BSP, brass body"');
  assert.equal(part.details, '1" BSP, brass body');
  assert.equal(part.quantity, 3);
  assert.equal(part.category, 'Valves');
});

test('leading zeroes, punctuation and local-language notes survive import', () => {
  const [part] = parseStock('Part,SKU,Quantity,Specs\nSensor,001-A/05,12,नया · 6–36 V');
  assert.equal(part.code, '001-A/05');
  assert.equal(part.details, 'नया · 6–36 V');
  assert.equal(part.quantity, 12);
});

test('the part code becomes the display name when the name cell is empty', () => {
  const [part] = parseStock('item,part code,stock\n,6204-ZZ,7');
  assert.equal(part.name, '6204-ZZ');
  assert.equal(part.code, part.name);
  assert.equal(part.quantity, 7);
  assert.equal(part.category, 'Bearings');
});

test('headerless rows use name, code, quantity, details in that order', () => {
  const [first, second] = parseStock('Cylinder,SC-40,,100 mm stroke\nGear,,9,Steel');
  assert.equal(first.quantity, 1);
  assert.equal(first.details, '100 mm stroke');
  assert.equal(second.code, '');
  assert.equal(second.quantity, 9);
  assert.equal(second.details, 'Steel');
});

test('the import limit counts inventory rows, excluding the header', () => {
  const lines = ['Name,Quantity', ...Array.from({ length: 25 }, (_, i) => 'Gear ' + i + ',3')];
  const accepted = parseStock(lines.join('\n'));
  assert.equal(accepted.length, 25);
  assert.equal(accepted.at(-1).name, 'Gear 24');
  assert.throws(() => parseStock([...lines, 'Motor,1'].join('\n')), /25 parts/);
});

test('quantities must be positive whole units within the supported range', () => {
  for (const qty of ['0', '-1', '1.2', '100000', 'unknown', '3 units']) {
    assert.throws(() => parseStock('Name,Qty\nGear,1\nMotor,' + qty), /line 3/, qty);
  }
  assert.equal(parseStock('Bearing,BR,99999')[0].quantity, 99999);
});

test('unclosed CSV quotes fail the batch with a line number', () => {
  const broken = 'name,code\nGear,M2\n"Belt, X-1\nSensor,M18';
  assert.throws(() => parseStock(broken), /quotes on line 3/);
  assert.throws(() => parseStock('"Motor,IM90'), /quotes on line 1/);
});

test('empty imports do not create placeholder listings', () => {
  assert.throws(() => parseStock('\n \t\r\n'), /at least one part/);
  assert.throws(() => parseStock('Part name,Model,Count'), /between 1 and 25/);
  assert.throws(() => parseStock('Item,SKU,Qty\n,,6'), /line 2/);
});

test('the longest permitted stock fields survive without truncation', () => {
  const fields = ['A'.repeat(90), 'B'.repeat(64), '1', 'C'.repeat(500)];
  const [part] = parseStock(fields.join(','));
  assert.deepEqual([part.name, part.code, part.details], [fields[0], fields[1], fields[3]]);
  for (const at of [0, 1, 3]) {
    const copy = [...fields];
    copy[at] += 'x';
    assert.throws(() => parseStock(copy.join(',')), /line 1/);
  }
});

test('a mixed sheet is classified without manual category columns', () => {
  const sheet = [
    '6204-ZZ', 'M12 PROXIMITY switch', 'V-Belt', 'Ball valve', 'AC contactor',
    'Roller chain', 'Induction MOTOR', 'Air cylinder', 'Spur gear', 'Seal kit',
  ];
  assert.deepEqual(parseStock(sheet.join('\n')).map((p) => p.category), [
    'Bearings', 'Sensors', 'Belts', 'Valves', 'Electrical',
    'Chains', 'Motors', 'Pneumatics', 'Gears', 'Other',
  ]);
});
