# What changes when a reviewer has limited time?

The [v7 public register replay](QUARTERLY.md) adds a second stage for eligible long windows. The following study describes v6.

The matcher proposes the same pairs under every order. A 64-tree model trained on synthetic files scores each proposal for review. A reviewer still needs evidence to confirm a link. The [v5 model notes](REVIEW.md) describe the inputs and training. This release retains the model and the rule-based matcher.

## Try a disagreement

Each example runs the matcher and rankers locally on a complete fictional ledger. The orange marker shows the selected pair. The colored part of the strip shows how much of the queue you plan to check. Expand either queue to compare the actual pairs and source labels. The source labels and the remittance notes derived from them are reserved for scoring and correction. Neither contributes features to the rankers.

| Selected example | Budget | Where the disputed payment appears | Source evidence |
| --- | --- | --- | --- |
| [Oriel Media](https://jaylrei.github.io/reconcile-ai/?case=compare) · v5 file 116 | 5 of 25 | AI 1, file order 23, largest gap 23, lowest score 9, missing reference 6, risk checklist 11, context 6 | Transfer P36 settles I28. I36 stays open. |
| [Oriel Express](https://jaylrei.github.io/reconcile-ai/?case=rule) · v5 file 351 | 6 of 28 | Context 1, AI 10 | P24 settles I20. I44 stays open. |
| [Oakland Glass](https://jaylrei.github.io/reconcile-ai/?case=value) · v6 file 88 | 7 of 32 | AI 18, AI × amount 5, largest invoice 3, context 3 | The $21,000 payment P13 belongs to I10. I20 stays open. |

The examples were selected **after** evaluation. The first two use same-party, same-amount alternatives within the date window, no payment reference and a free replacement invoice. The third illustrates a change in objective. A reviewer sorting solely by amount would also catch that payment. See the [selection script](../scripts/walkthrough-cases.ts).

## A second simulator

The [protocol](../evaluation/order-protocol.md) and [generator](../evaluation/settlements.ts) were frozen before scoring. The four profiles each contribute 120 files of 60 invoices, for 28,800 invoices total. There were 15,925 one-to-one proposals, including 12,490 correct and 3,435 wrong ones. Of 12,875 invoices without a proposal, 8,725 had a source payment. Reordering cannot recover those omissions.

We inspect the first 20% of proposals per file, rounded up, for 3,378 slots. Error recall is the fraction of all wrong links in those slots. Amount recall is the fraction of face amounts attached to all wrong links in those slots. Neither implies money saved or mistakes actually corrected.

| Order | Wrong links surfaced | Error recall | Amount recall |
| --- | ---: | ---: | ---: |
| Context rule | 1,364 | 39.71% | 37.07% |
| AI | 1,575 | 45.85% | 42.27% |
| Hybrid | 1,596 | 46.46% | 43.22% |
| Largest invoice | 739 | 21.51% | 82.32% |
| AI × amount | 1,211 | 35.25% | 85.92% |

Hybrid sums reciprocal ranks with weights 3 and 1 for AI and context, respectively, and offset 10 on zero-based positions. It improved count recall by **0.61 percentage points**. The paired 95% bootstrap interval across 2,000 stratified file resamples was +0.03 to +1.16 points. The predeclared minimum was +2 points, so the default stays AI. The two amount-oriented orders remain optional. AI × amount multiplies invoice face amount by the sigmoid of a model margin. This is a heuristic with no calibration to financial loss.

| Profile | Context | AI | Hybrid |
| --- | ---: | ---: | ---: |
| Recurring installments | 35.36% | 40.62% | 41.22% |
| Corporate references | 69.37% | 74.04% | 75.05% |
| Arrears | 38.52% | 40.11% | 41.06% |
| Mixed missing fields | 28.49% | 43.14% | 43.03% |

## Does AI catch anything the rules miss?

In this **exploratory** breakdown, the same six v5 rule orders compete for the same number of individual slots. On the new files the best single rule was context. AI surfaced 603 mistakes outside the context cutoff and missed 392 that context surfaced. The net difference was 211 mistakes or +6.14 percentage points. A separate unstratified paired file bootstrap with 2,000 draws gave +4.64 to +7.59 points. These intervals describe simulation variability only.

| Inclusion among the first slots | Earlier 400 files | New 480 files |
| --- | ---: | ---: |
| AI only, none of the six rules | 80 | 80 |
| At least one rule, AI absent | 358 | 1,362 |
| AI and at least one rule | 943 | 1,495 |
| Neither AI nor any rule | 200 | 498 |
| All wrong proposals | 1,581 | 3,435 |

The union of six lists can use more slots than any single order. Its coverage is a diagnostic. A different rule or a larger budget could catch a featured example. Both simulations rely on assumptions shared by their authors. Neither represents production data.

## Use your own files

Choose **Compare orders** under **To review**. A local worker scores pending one-to-one proposals. Search for an invoice or payment, change the comparator or budget, and inspect the first three rows. Apply one order or open the selected pair. Unassigned rows remain available. Changing order leaves all links and prior decisions untouched. No simulated answers appear on uploaded data. Sorting is a view preference for this session.

After a rejection, the [recovery panel](../src/ui/Recovery.tsx) offers up to three available alternatives involving either released record. It checks references, legal forms, date windows, amounts and split reservations. It only considers a subset with a shared name key, reference or amount. Review both sides before confirming. Undo the replacement and rejection separately. If evidence is weak, leave the pair open.

## Reproduce

Run these commands after installing dependencies with `npm ci`.

```sh
npm run orders:check
npm run orders:breakdown
npm run cases:check
npm test
npm run package
npx playwright install chromium --only-shell
npm run test:browser
```

[Study results](../evaluation/order-results.json) · [Overlap counts](../evaluation/disagreements.json) · [Ranking code](../src/core/orders.ts) · [Pending participant study](USABILITY.md) · [Local field evaluation](MODEL.md#run-a-private-comparison)
