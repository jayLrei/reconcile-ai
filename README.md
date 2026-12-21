# Reconcile AI

Match invoices to incoming payments, inspect uncertain pairs and export the decisions as a CSV. Everything runs in your browser, including a small machine learning model.

**[Open the live demo](https://jaylrei.github.io/reconcile-ai/)** · **[Download the offline app](https://jaylrei.github.io/reconcile-ai/reconcile-ai.zip)** · [How matching works](docs/MODEL.md) · [Sample files](examples/)

[![Reconcile AI showing a $150 difference between an invoice and payment from Orbit Studio](docs/images/workspace.png)](https://jaylrei.github.io/reconcile-ai/)

## Try it in a minute

1. Open the demo and select **Orbit Studio**. The invoice is for **$4,850**. The bank recorded **$4,700** under **Orbit Studio LLC**.
2. Check the reference and dates. **Approve match** links the two records and keeps the $150 difference visible. **Reject** releases the payment so you can assign it elsewhere.
3. Use **Activity** to undo a decision. Use **Export** to download every pair and unmatched row, including rows outside the current filter.

The sample contains 48 fictional invoices and 44 payments. It starts with 36 exact matches, 8 suggestions and 4 invoices without a payment.

## Use your own files

For offline use, unzip the [download](https://jaylrei.github.io/reconcile-ai/reconcile-ai.zip) and open `index.html` in a recent desktop browser. No installation, sign-in or API key is required.

Choose **New reconciliation**. Drop one invoice file and one payment file into the workspace. Select a currency, check the suggested column mappings and the example values, then select **Reconcile**.

| Field | Example | Requirement |
| --- | --- | --- |
| Customer or payer | Orbit Studio LLC | Required |
| Amount | 4700.00 | Positive, in the same currency for both files |
| Reference | INV-1048 | Optional. Use an invoice reference shared by both files |
| Date | 2026-11-27 | Optional. Use year, month and day in that order |

- **CSV or TSV** — use a header row. Common English and Korean column names are recognized. You can override every mapping.
- **Excel** — use an XLSX workbook. The first worksheet is read. Format references with leading zeros as text.
- **Text PDF** — use a simple left-aligned table with headers on every page, or a labeled record per page. See [examples and limitations](docs/IMPORTS.md).
- **Limits** — 5 MB and 1,000 transactions per file, with up to 25 PDF pages. One invoice can link to one payment. Split payments, refunds, currency conversions and scanned documents are outside this release.

**Export before closing the tab.** Files, pairings and activity live in memory. There is no application server, analytics, local database or upload endpoint. The hosted demo loads static assets from GitHub Pages. Use the offline download if you want to disconnect entirely.

## What gets matched?

An automatic match requires a unique shared reference, the same normalized name and equal amounts. A local logistic regression model ranks other candidates. The detail panel shows both records, the amount difference and the evidence behind the suggestion. A high score alone cannot approve a pair.

Amounts use integer minor units. Approval changes the association between records, leaving their original values intact. Use **Differences only** to revisit short payments even after approval.

The [model notes](docs/MODEL.md) include the feature definitions, evaluation method and limitations. Training and evaluation use synthetic examples. Verify suggestions against your source records before relying on the export.

<details>
<summary>Dark mode and mobile layouts</summary>

![Dark workspace with sample transactions](docs/images/dark.png)

<img src="docs/images/mobile.png" width="320" alt="Mobile workspace with filters and transaction list">

</details>

## Run from source

Use Node.js 22.13 or newer and npm.

```sh
git clone https://github.com/jayLrei/reconcile-ai.git
cd reconcile-ai
npm ci
npm run dev
```

Open the address printed by Vite. The repository includes the model weights.

| Command | Purpose |
| --- | --- |
| `npm test` | Run core matching, parsing and export tests |
| `npm run evaluate` | Compare pair classification against a rule on generated examples |
| `npm run train` | Rebuild the model weights from a fixed seed |
| `npm run build` | Type-check and produce a standalone `dist/index.html` |
| `npm run package` | Build the app and bundle notices and example files in `dist/reconcile-ai.zip` |
| `npm run test:browser` | Test the built file offline after installing Playwright Chromium |

The UI uses React, TypeScript and CSS. [The matching engine](src/core/match.ts) is independent of React. [Parsing and export](src/core/files.ts) are separate from [feature extraction](src/core/features.ts).

## Contributing

Bug reports with small, fictional input files are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks and privacy guidelines. Please keep real business records out of issues and pull requests.

Released under the [MIT License](LICENSE). The offline bundle includes third-party notices for its dependencies.
