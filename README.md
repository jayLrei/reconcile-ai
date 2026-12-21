# Reconcile AI

Match invoices to incoming payments in your browser. Spot missing transfers, check differences side by side and export a reviewable CSV. The app runs locally, including its small matching model.

**[Try the demo](https://jaylrei.github.io/reconcile-ai/?lang=en)** · [한국어로 시작하기](https://jaylrei.github.io/reconcile-ai/?lang=ko) · [Download the offline ZIP](https://jaylrei.github.io/reconcile-ai/reconcile-ai.zip) · [Release history](https://github.com/jayLrei/reconcile-ai/releases)

[![Two receipts from Orbit Studio show a $4,850 invoice and a $4,700 payment. The note shows $150 short.](docs/images/home.png)](https://jaylrei.github.io/reconcile-ai/)

## Watch a review

[![Recorded walkthrough showing candidate comparison, two payments against one invoice and CSV export](docs/images/walkthrough.gif)](https://jaylrei.github.io/reconcile-ai/?case=rank)

[Download the recording](https://raw.githubusercontent.com/jayLrei/reconcile-ai/main/docs/images/walkthrough.webm) · [Run the three-task study](https://jaylrei.github.io/reconcile-ai/?study=1)

| Try a case | What to check |
| --- | --- |
| [Three equal payments](https://jaylrei.github.io/reconcile-ai/?case=rank) | Compare three $4,300 transfers with no reference. Check name similarity and timing against a receipt from Capsule Digitl dated November 28. |
| [Split payment](https://jaylrei.github.io/reconcile-ai/?case=split) | Review the $3,000 and $3,120 deposits for a single $6,120 invoice. |
| [Consolidated transfer](https://jaylrei.github.io/reconcile-ai/?case=batch) | The sample remittance covers invoices I17 and I44 with P50. Add P50 and I44, then verify the payer. |
| [Documented fee](https://jaylrei.github.io/reconcile-ai/?case=fee) | In this example a fee receipt explains the $125 difference. Enter 125 and confirm the evidence. Keep unexplained differences open. |

[Candidate comparison](docs/images/rank.png) · [Split review](docs/images/split.png)

## Follow one payment

Orbit Studio owes **$4,850**. Two transfers carry the same reference. One is **$4,700**, the other is **$1**. Which belongs to the invoice? How much is still outstanding?

1. Open the demo and click the receipts. The app compares the two source records and suggests the $4,700 payment.
2. Choose **Approve match**. The linked count rises from 36 to 37. Select **Linked** to check the $150 difference, which stays visible after approval.
3. Search for `P45` under **All** to find the separate $1 deposit. Use **Activity** to undo or redo a decision.
4. Choose **Export** and download the complete CSV, including unresolved entries and both source amounts.

![Review queue alongside a selected invoice, payment, difference and reason for the suggestion](docs/images/workspace.png)

[Mobile review](docs/images/mobile.png) · [Dark mode](docs/images/dark.png) · [Korean interface](docs/images/home-ko.png)

## Compare your files

Download and extract the ZIP, then open `index.html` in a modern desktop browser. Choose **Compare files**, add an invoice list and a payment list, verify the detected columns and select a shared currency. The bundle includes sample files. No installation, API key or account is required.

| Input | Limit per file | What to prepare |
| --- | --- | --- |
| CSV or TSV | 100,000 records, 25 MB | Header row, name and positive amount |
| Excel (.xlsx) | 1,000 records, 5 MB | First sheet with the same fields |
| Text PDF | 1,000 records, 5 MB, 25 pages | Aligned tables or one labeled entry per page |

A shared reference and date improve matching. See the [import guide](docs/IMPORTS.md) and sample [invoices](examples/sample-invoices.csv) and [payments](examples/sample-payments.csv). The interface supports English and Korean. Export columns and status codes remain in English.

**Privacy.** Parsing, scoring and CSV creation run on the device. This app has no analytics or upload API. The hosted page requires a connection to load. Use the ZIP to work offline. Sessions live in memory unless you explicitly save a copy to browser storage. That copy includes transaction details, filenames and history. Anyone with access to the browser profile may be able to read it. Avoid saving on shared devices and delete the copy when finished. External links open GitHub.

**Scope.** One-to-one suggestions, human-confirmed splits and consolidated transfers, plus explicit fees. Check the underlying documents before acting. A confirmed single link can still have a balance. Groups must balance exactly. Many-to-many allocations, refunds, currency conversion, scanned PDFs and ledger posting are outside the scope of this tool. Version 3 adds Group ID and Fee to CSV exports. See the [column guide](docs/IMPORTS.md#export) before reusing a v2 spreadsheet formula.

## How the matching works

- A unique reference on both sides, equal amounts and equal normalized names allow an automatic link. When both dates exist, eligible payments must arrive within 0–120 days of the invoice.
- A local logistic regression model ranks plausible alternatives. Amount and reference checks limit the choices. Close ties stay unlinked.
- Reviewers can reject a suggestion, choose another available record or leave an entry open. Each source row appears exactly once in the export.

The synthetic demo has 48 invoices and 50 payments. A unique-reference lookup finds 39 of 44 known pairs. The full pipeline finds all 44, including eight suggestions that require review. These numbers describe the bundled example.

On a [separately authored set of 30 synthetic cases](evaluation/holdout.json), the rules-only pipeline scored **0.625 F1** and the model-assisted pipeline scored **0.821 F1**. Correct links rose from 10 to 16, and incorrect links rose from 3 to 4. The [model evaluation](docs/MODEL.md) lists errors, limitations and the separate 1,200-pair experiment. Independent accounting-user validation is pending.

## Run from source

Use Node.js 22.13 or newer and npm.

```sh
git clone https://github.com/jayLrei/reconcile-ai.git
cd reconcile-ai
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm test` | Check matching, file parsing, row integrity and reversible decisions |
| `npm run evaluate` | Compare rules and the classifier, then check complete assignments |
| `npm run holdout` | Compare exact lookup, rules and model-assisted assignment on 30 separate cases |
| `npm run walkthrough` | Record the bundled sample as a GIF and WebM after packaging and installing Chromium |
| `npm run benchmark` | Time the matching engine on generated records |
| `npm run package` | Type-check and build the self-contained HTML and portable ZIP |
| `npx playwright install chromium --only-shell` | Install the headless browser for local tests |
| `npm run test:browser` | Exercise the built HTML with networking disabled |
| `npm run screenshots` | Regenerate previews and check viewport widths |

Read the [engineering notes](docs/ENGINEERING.md) for the $1 regression, worker design and end-to-end measurements. To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md) or [try a short usability task](docs/USABILITY.md). Please use invented data in all public reports.

[MIT](LICENSE) · Bundled third-party license notices ship with the ZIP.
