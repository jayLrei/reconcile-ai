# Import guide

## Try the samples

Download [sample-invoices.xlsx](../examples/sample-invoices.xlsx) and [sample-payments.csv](../examples/sample-payments.csv), or use the corresponding files in the offline ZIP. Select **Compare files**, add both files, keep USD and review the detected columns. Imported files start with zero confirmed invoices by default. The built-in demo uses the optional automatic mode, starting with 36 of 48 invoices linked. Only enable that option if you know the references are reliable and unique beyond this file. Reimport to apply current checks to a historical snapshot.

The [safety demo](https://jaylrei.github.io/reconcile-ai/?case=safety) shows a 60/40 split, a three-part split, conflicting company forms and competing sums. A proposed split stays unlinked in exported data until approved. Verify the original evidence before overriding a warning.

## AI review order

Fresh imports show pending one-to-one suggestions in AI review order. The model uses only the records in this import. Turn the switch off to check the original invoice order. Open the other tabs to see confirmed links or all rows. A position in the queue does not imply a confirmed error. Review every proposal before acting. The switch affects only the view. [Try the monthly payment example](https://jaylrei.github.io/reconcile-ai/?case=priority).

## Prepare a file

Use one header row and one transaction per row. Avoid merged cells, subtotal rows, footers and blank column titles. Keep account details and other unrelated data out of the files. The same column cannot represent two different fields. Dates and references can be skipped.

| Input | Accepted format |
| --- | --- |
| CSV or TSV | Up to 100,000 nonempty records and 25 MB per input |
| XLSX or text PDF | Up to 1,000 nonempty records and 5 MB per input. Excel uses the first sheet. PDF accepts at most 25 pages |
| Columns | 2–80 |
| Names and references | Up to 180 characters per field |
| Dates | Year first, such as `2026-11-21`. Native Excel date cells also work |
| Amounts | Positive numbers. Period for decimals and optional comma groups for thousands |
| Currencies | USD, EUR, GBP, KRW, JPY, CAD, AUD and INR. Choose one for both inputs |

KRW and JPY use whole units. Other supported currencies accept up to two nonzero decimal places. Each amount is limited to one trillion minor units. If a column named `Currency` is present, its nonempty values must agree with the chosen currency. Keep identifiers with leading zeros as text.

## Delimited files

Use UTF-8 CSV or TSV. If UTF-8 decoding produces replacement characters, the importer tries EUC-KR. Quote fields containing commas.

```csv
Customer,Reference,Date,Amount,Currency
Orbit Studio,INV-1048,2026-11-26,"4,850.00",USD
```

```csv
Payer,Reference,Date,Amount,Currency
Orbit Studio LLC,INV-1048,2026-11-27,4700.00,USD
```

## PDF

Use selectable text. Each page can have one simple table with the same recognizable column headers, aligned to the left. Wrap-free cells work best. Avoid rotated pages, repeated footers, decorative text below the table and multiple tables on a page.

A second option is a single labeled invoice or payment on each page. Keep all the values on the same lines as their labels.

```text
Customer: Orbit Studio
Reference: INV-1048
Date: 2026-11-26
Amount: 4850.00
```

Check the record count, detected columns and extracted amounts before relying on a PDF import. Scanned pages and arbitrary layouts are unsupported. When in doubt, use a CSV export.

## Export

The export includes every row, including items hidden by filters. Column labels and statuses stay in English. **Matched** means an automatic link, **Review** means a suggestion, **Approved** marks a human decision and **Unmatched** means only one record is present. Difference is invoiced minus received. A positive amount indicates a shortfall.

**Version 3 CSV change.** Three fields close each row in the order `Group ID`, `Fee`, `Difference`. Map by header when importing exports from an older version. A confirmed group has a stable ID derived from its first invoice. Each original invoice and payment appears once. If a group spans several lines, the shorter side has blank cells on the extra lines. Read the fee and net difference once on the first line. Sum the original amounts across all lines. A group must satisfy invoiced = received + documented fee. An ordinary link may retain a shortfall.

For a concrete example, try [Focalpoint](https://jaylrei.github.io/reconcile-ai/?case=split). The $6,120 invoice and the $3,000 and $3,120 transfers appear on two lines sharing G-I4. In the [batch example](https://jaylrei.github.io/reconcile-ai/?case=batch), select payment P50 and invoice I44 to join I17. The payer differs, so check the simulated remittance advice before confirming. Releasing a group returns its members to the queue. Undo restores the prior allocation.

The CSV includes the status, currency, both names and references, dates, amounts, source row IDs and the difference. Row IDs start at I1 for invoices and P1 for payments and count nonempty data records. For an unlinked row the missing side is blank and counts as zero in the difference. Text fields that look like spreadsheet formulas receive a leading apostrophe. Review the exported data as you would any other financial document.
