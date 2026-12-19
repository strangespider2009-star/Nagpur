import { createReadStream } from 'node:fs';
import { parseStock } from '../src/model.ts';

async function readSource(path) {
  const input = path === '-' ? process.stdin : createReadStream(path);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of input) {
    bytes += chunk.length;
    if (bytes > 100000) throw Error('Split the source into files of at most 100,000 bytes.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function review(items) {
  const totalUnits = items.reduce((sum, part) => sum + part.quantity, 0);
  const warnings = [];
  const codes = new Map();
  items.forEach((part, index) => {
    const item = index + 1;
    const key = part.code.toLowerCase().replace(/\s+/g, '');
    if (part.category === 'Other') warnings.push({ item, reason: 'check-category' });
    if (!key) {
      warnings.push({ item, reason: 'missing-code' });
      return;
    }
    if (codes.has(key)) {
      warnings.push({ item, reason: 'repeated-code', firstItem: codes.get(key) });
    } else {
      codes.set(key, item);
    }
  });
  return { rows: items.length, totalUnits, items, warnings };
}

const args = process.argv.slice(2);
const usage = 'node scripts/review-stock.mjs <file|->';
if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
  console.log(usage);
  console.log('Pass a CSV, tab-separated or plain text file, or use - for standard input.');
  console.log('The JSON preview contains items, row and unit counts, and review warnings.');
  console.log('Item numbers start at 1 after headings and blank lines are removed.');
  console.log('The preview runs locally and publishes nothing.');
} else if (args.length !== 1) {
  console.error(usage);
  process.exitCode = 2;
} else {
  try {
    const source = await readSource(args[0]);
    const report = review(parseStock(source));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
