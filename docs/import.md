# Import a supplier stock list

Open **List a part → Import stock**. Use **Choose CSV or text file** or paste the rows directly. Choosing a file only fills the editor. **Review parts** lets you check the rows before you publish them.

## Start with a working example

| Source | Example | Expected review |
| --- | --- | --- |
| CSV export | [stock.csv](../examples/stock.csv) | Three parts and nine units. The comma inside the valve name stays in one field. |
| Spreadsheet | [storeroom.tsv](../examples/storeroom.tsv) | A roller chain and motor. The quantity column comes first. |
| Paper notebook | [paper-list.txt](../examples/paper-list.txt) | Three single units. Check the spelling and add part numbers where available. |

Use one physical line per item and up to 25 items per batch. Save as UTF-8. File uploads accept up to 100,000 bytes. Export a spreadsheet as CSV or paste its cells as tab-separated text.

## Prepare the columns

Without headings, use the order shown below. With headings, include a name column so the importer can detect the header. Columns can then appear in any order.

| Column | Example heading | Checks |
| --- | --- | --- |
| Part name | Name or Item Name | Use 2 to 90 characters. A blank name falls back to the code. |
| Part number | SKU or Part No. | Optional, up to 64 characters. Keep leading zeroes and seal suffixes. |
| Quantity | Qty or Units | A whole number from 1 to 99,999. A blank cell defaults to one. |
| Specifications | Details or Specs | Up to 500 characters. Include dimensions and fit information here. |

Put quotes around a CSV field that contains a comma. Double a quote mark inside a quoted field. This example records a 1-inch inlet.

```csv
name,code,quantity,details
"Ball valve, brass",BV-25,2,"1"" inlet, threaded"
```

## Review and publish

1. Check the item count, quantities, codes and inferred categories. A one-column paper list places each line in the name field.
2. Correct names, quantities, categories and part numbers in the review screen. Use **Edit source** for specifications. Returning to the source discards edits made on the review screen.
3. Check the company, industrial area and contact. They apply to the whole batch. Use separate batches for different locations. Imported condition defaults to **Unspecified**. Use **Single part** to specify condition.
4. Publish once. Each row becomes an independent listing. Check **My activity** in the same browser before retrying a submission if the connection drops.

Keep contact details in the contact field. Names, codes and specifications are public on an open listing.

## Preview a file offline

From the repository root, run one of these commands with Node.js 22.18 or newer. The checker uses the same parser as the website and prints a JSON report without contacting the exchange.

```sh
node scripts/review-stock.mjs examples/stock.csv
node scripts/review-stock.mjs - < examples/storeroom.tsv
node scripts/review-stock.mjs --help
```

The report includes `rows`, `totalUnits`, the parsed `items` and any `warnings`. Warning numbers start at one and count items after skipping the header and blank lines. The CSV example flags the third item for a missing part number.

| Warning | What to check |
| --- | --- |
| `missing-code` | Add the exact part number if available. A blank code is allowed. |
| `repeated-code` | Compare the item with `firstItem`. The checker ignores case and spaces and keeps every row so you can decide whether the lots are distinct. |
| `check-category` | The inferred category is **Other**. Pick a more precise category during review if possible. |

Exit code 0 indicates a successful preview, including warnings. Code 1 indicates a read or validation error. Code 2 indicates the wrong number of arguments. Diagnostics go to standard error.

## Fix an import error

- For a quote error, check the affected nonblank line for a missing closing quote. Replace line breaks within a cell with spaces.
- For a name or quantity error, check the four field limits above. Enter a numeric quantity without a unit label. The parser counts the header in error line numbers and skips blank lines.
- For unexpectedly shifted fields, check the first line. A tab there selects tab separation for the entire file. Use one delimiter throughout.
- For an oversized file, split it into smaller batches with a header on each file. Keep every batch within both the byte and row limits.
