import { readFileSync } from 'node:fs';
import { parseStock } from '../src/model.ts';

function review(items) {
  const totalUnits = items.reduce((sum, part) => sum + part.quantity, 0);
  return { rows: items.length, totalUnits, items };
}

const args = process.argv.slice(2);
if (args.length !== 1) {
  console.error('Usage  node scripts/review-stock.mjs <file|->');
  process.exitCode = 2;
} else {
  try {
    const source = readFileSync(args[0] === '-' ? 0 : args[0], 'utf8');
    const report = review(parseStock(source));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
