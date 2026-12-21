# Reconcile AI

A customer paid $220. Five invoices have that exact amount. Which one did they pay?

Reconcile AI compares invoices and bank payments in your browser. Rules propose links. A local tree ensemble puts likely mistakes near the top for you to check. Verify a payment, fix a link and export the results. No account or API key required.

**[Try AI vs rules](https://jaylrei.github.io/reconcile-ai/?case=compare&lang=en)** · [Open the app](https://jaylrei.github.io/reconcile-ai/?lang=en) · [한국어로 시작하기](https://jaylrei.github.io/reconcile-ai/?lang=ko) · [Download the offline ZIP](https://jaylrei.github.io/reconcile-ai/reconcile-ai.zip) · [Release history](https://github.com/jayLrei/reconcile-ai/releases)

[![Two receipts from Orbit Studio show a $4,850 invoice and a $4,700 payment. The note shows $150 short.](docs/images/home.png)](https://jaylrei.github.io/reconcile-ai/)

## What changed on real payment records?

[Explore the quarterly results](https://jaylrei.github.io/reconcile-ai/?case=quarter&lang=en) · [한국어 검증 화면](https://jaylrei.github.io/reconcile-ai/?case=quarter&lang=ko) · [Methods and limitations](docs/QUARTERLY.md)

When the same vendor sends several equal bills, a payment can look like a good match for the wrong month. v7 checks the order of repeated amounts and how long similar payments take. It applies the extra model to long, fully dated files with no payment references and at least 100 rows per side.

We reconstructed separate lists from West Hollywood's public vendor payments. With each document assigned to its own quarter, a bill and its payment can land in different files. Reviewing the first 20% of proposals per quarter surfaced **1,532 of 1,767 errors with v7**, compared with 784 for v6 and 1,221 for a new sequence rule. In a separate replay including grouped payments, the rule led by 80. The dashboard shows both.

[![Public register replay with controls for time window and review budget](docs/images/quarter.png)](https://jaylrei.github.io/reconcile-ai/?case=quarter&lang=en)

These are errors in the app's proposed links on reserved dates from one city. A reconstructed register cannot establish accuracy on independent bank statements, time saved or actual financial losses.

## What can you catch in five checks?

[Open the $220 case](https://jaylrei.github.io/reconcile-ai/?case=compare&lang=en). The learned order puts the disputed payment first in a queue of 25. Six rule-based orders put it between sixth and twenty-third. Open both lists. The model and the context rule each surface two mistakes in the first five, but they flag different pairs.

1. Change the review budget from 20% to 40%. See which rules now include this payment.
2. Open the remittance note. Choose the invoice it names, confirm the correction and inspect the updated ledger. Undo each decision individually.
3. [Try the reverse case](https://jaylrei.github.io/reconcile-ai/?case=rule&lang=en) where the context rule wins, or [inspect a $21,000 transfer](https://jaylrei.github.io/reconcile-ai/?case=value&lang=en) where the cost of missing a large invoice matters.

[![The learned queue and context rule put the same simulated payment at positions 1 and 6.](docs/images/compare.png)](https://jaylrei.github.io/reconcile-ai/?case=compare&lang=en)

These examples were selected after evaluation. They illustrate queue priorities. Only the reviewer can verify the payment against external evidence.

**The broader result** · Across 480 new simulated files with 3,435 wrong proposals, checking the first 20% per file (rounded up) surfaced **1,575 errors with AI (45.85%)** and **1,364 with the context rule (39.71%)**. The hybrid reached 46.46%, below the improvement required to change the default. Real-world time savings are unknown.

[Reproduce the v6 study](docs/ORDERS.md) · [Blind review test](https://jaylrei.github.io/reconcile-ai/?case=trial&lang=en) · [Mobile preview](docs/images/compare-mobile.png) · [한국어 체험](https://jaylrei.github.io/reconcile-ai/?case=compare&lang=ko)

## Can you spot the wrong month?

Linden pays $1,800 in February. Two monthly invoices have the same amount. The proposed February link scores 99/100. **[Open the AI review demo](https://jaylrei.github.io/reconcile-ai/?case=priority)** and check the remittance note. It identifies January. Toggle **AI review order** to see why this pair is easy to miss in file order.

[![Linden payment with a repeated amount and a separate remittance note](docs/images/priority.png)](https://jaylrei.github.io/reconcile-ai/?case=priority)

In the earlier v5 test on 400 simulated files, the same 2,465 review slots contained **1,023 of 1,581 wrong proposals (64.7%)** with the model and **820 (51.9%)** with the strongest development rule. The remaining 558 mistakes still require attention. The model reorders the same proposed links. Independent field results and human review times remain unknown.

[Explore budgets and missing data](https://jaylrei.github.io/reconcile-ai/?case=review) · [Read the study](docs/REVIEW.md) · [Inspect the results](evaluation/review-results.json)

## Watch a review

[![Recorded walkthrough showing candidate comparison, two payments against one invoice and CSV export](docs/images/walkthrough.gif)](https://jaylrei.github.io/reconcile-ai/?case=rank)

[Download the recording](https://raw.githubusercontent.com/jayLrei/reconcile-ai/main/docs/images/walkthrough.webm) · [Run the three-task study](https://jaylrei.github.io/reconcile-ai/?study=1)

| Try a case | What to check |
| --- | --- |
| [AI review order](https://jaylrei.github.io/reconcile-ai/?case=review) | Explore 10%, 20% and 40% review budgets. See how many wrong proposals appear early under seven orderings. |
| [Rules vs ML](https://jaylrei.github.io/reconcile-ai/?case=evidence) | Compare five methods on the same simulated ledgers. Remove dates or references to see how rankings change. |
| [Split and company checks](https://jaylrei.github.io/reconcile-ai/?case=safety) | Review a $600 + $400 split, three payments, two competing sums and matching references on Atlas Co. and Atlas LLC. |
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

Download and extract the ZIP, then open `index.html` in a modern desktop browser. Choose **Compare files**, add an invoice list and a payment list, verify the detected columns and select a shared currency. The bundle includes sample files. Imports require confirmation even for exact matches by default. Use automatic linking only when references are reliable and never reused. The built-in demo shows the optional automatic mode. No installation, API key or account is required.

In **To review**, choose **Compare orders**. Search by name, reference or ID, compare ranks, then apply an order or inspect the selected pair. A rejected suggestion can show up to three available alternatives. Verify the original records and confirm a replacement, or leave it unresolved. Imported data has no answer key.

| Input | Limit per file | What to prepare |
| --- | --- | --- |
| CSV or TSV | 100,000 records, 25 MB | Header row, name and positive amount |
| Excel (.xlsx) | 1,000 records, 5 MB | First sheet with the same fields |
| Text PDF | 1,000 records, 5 MB, 25 pages | Aligned tables or one labeled entry per page |

A shared reference and date improve matching. See the [import guide](docs/IMPORTS.md) and sample [invoices](examples/sample-invoices.csv) and [payments](examples/sample-payments.csv). The interface supports English and Korean. Export columns and status codes remain in English.

**Privacy.** Parsing, scoring and CSV creation run on the device. This app has no analytics or upload API. The hosted page requires a connection to load. Use the ZIP to work offline. Sessions live in memory unless you explicitly save a copy to browser storage. That copy includes transaction details, filenames and history. Anyone with access to the browser profile may be able to read it. Avoid saving on shared devices and delete the copy when finished. External links open GitHub.

**Scope.** One-to-one suggestions, human-confirmed splits and consolidated transfers, plus explicit fees. Check the underlying documents before acting. A confirmed single link can still have a balance. Groups must balance exactly. Many-to-many allocations, refunds, currency conversion, scanned PDFs and ledger posting are outside the scope of this tool. Version 3 adds Group ID and Fee to CSV exports. See the [column guide](docs/IMPORTS.md#export) before reusing a v2 spreadsheet formula.

## Why rules still choose payment links

On 900 generated batches with 5,400 invoices, the selected rule reached **0.743 F1** and the selected logistic model reached **0.691**. The model beat the amount-only baseline (0.668) but fell behind both multi-signal rules. In the original condition, 8 of 333 seemingly exact automatic links would have been wrong. That finding changed the default on file imports.

[![Comparison of all five methods on the original synthetic ledgers](docs/images/evidence.png)](https://jaylrei.github.io/reconcile-ai/?case=evidence)

These are **one-to-one proposals**, including wrong suggestions a reviewer may catch. The benchmark measures synthetic matching, with no independent evidence of accuracy or time savings on real books. See the [predefined protocol](evaluation/protocol.md), [results](evaluation/results.json), [failure analysis and local evaluation guide](docs/MODEL.md).

- A reference unique on both sides can reserve a pair when the amount and normalized identity match. Dates, when both present, must fall within a 0–120 day settlement window. Conflicting recognized company forms block suggestions.
- Before ranking single deposits, check for a unique two- or three-payment sum within a bounded same-name group. Reviewers must confirm it. Competing sums stay open.
- Matching references come first. The rule weights name and amount at 40% each and timing at 20%. Without dates it splits weight equally between name and amount. Both sides must prefer each other by a clear margin.
- Reviewers can change, reject or leave suggestions open. A saved session preserves previous decisions. Import again to apply the latest safeguards.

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
| `npm run train:review` | Recreate the local error-ranking ensemble |
| `npm run registers:fetch` | Download the official register extracts into a Git-ignored directory |
| `npm run registers:fit-check` | Refit the second stage locally and verify the published weights |
| `npm run registers:check` | Reproduce the public payment report and compare its counts and file hashes |
| `npm run review:check` | Verify queue results and adoption gates on 400 held-out synthetic files |
| `npm run orders:check` | Reproduce the frozen v6 comparison, intervals and decision on 480 new files |
| `npm run orders:breakdown` | Count errors unique to one review order and overlaps across both simulations |
| `npm run cases:check` | Rebuild the walkthrough and pilot inputs in memory and verify the bundled data |
| `npm run review:transfer` | Repeat the review diagnostic on the older simulator |
| `npm run compare` | Reproduce the full report, masks, confidence intervals and selected method |
| `npm run sensitivity` | Check sensitivity to the cutoff for missing references |
| `npm run field -- evaluation/format-example.json` | Evaluate your own one-to-one labels offline using the example schema |
| `npm run evaluate` | Compare rules and the classifier, then check complete assignments |
| `npm run holdout` | Compare exact lookup, rules and model-assisted assignment on 30 separate cases |
| `npm run walkthrough` | Record the bundled sample as a GIF and WebM after packaging and installing Chromium |
| `npm run benchmark:review` | Time 100,000 suggestions through first paint in offline Chromium with automatic confirmation off |
| `npm run benchmark` | Time the matching engine on generated records |
| `npm run package` | Type-check and build the self-contained HTML and portable ZIP |
| `npx playwright install chromium --only-shell` | Install the headless browser for local tests |
| `npm run test:browser` | Exercise the built HTML with networking disabled |
| `npm run screenshots` | Regenerate previews and check viewport widths |

Read the [engineering notes](docs/ENGINEERING.md) for the $1 regression, worker design and end-to-end measurements. To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md) or [try a short usability task](docs/USABILITY.md). Please use invented data in all public reports.

[MIT](LICENSE) · Bundled third-party license notices ship with the ZIP.
