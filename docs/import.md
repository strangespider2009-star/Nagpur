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
