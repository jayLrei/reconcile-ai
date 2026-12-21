# Does a learned review order help?

[Try the recurring invoice](https://jaylrei.github.io/reconcile-ai/?case=priority) · [Change the review budget](https://jaylrei.github.io/reconcile-ai/?case=review) · [Frozen protocol](../evaluation/review-protocol.md) · [Results](../evaluation/review-results.json)

The matcher chooses proposed links using [weighted rules](MODEL.md). A separate model ranks pending one-to-one proposals by how likely they are to need correction. It runs in the browser. It cannot approve a payment, edit an amount, remove an invoice or change an exported decision.

In the demo, a payment from Linden arrives in February. Two monthly invoices have the same amount. The matcher gives the February link a score of 99/100. The review queue brings it to the top. Open the simulated remittance note to see that the customer paid January. The note is separate evidence that the model never receives. This example illustrates the workflow and contributes no benchmark observations.

See the [v6 review comparison](ORDERS.md) for a different simulator, competing orders, a correction flow and a high-value case. The results below refer to the v5 experiment.

## Why change the order?

The older [v4 experiment](MODEL.md) had 784 false proposals. Of those, 725 had no shared reference. Simply checking the dollar gap first can miss a plausible but wrong link. We evaluated the order in which a reviewer sees the same set of proposed links.

1. The [first commit](https://github.com/jayLrei/reconcile-ai/commit/c49f437) sets the task, generator, sample sizes, comparator selection, review budget and adoption gates.
2. The [second commit](https://github.com/jayLrei/reconcile-ai/commit/37d8803) freezes model weights, rule competitors and scoring before the new test run.
3. Each simulated file has 48 invoices. Train on 960 files, select the strongest rule on 200 development files, then evaluate on 400 unseen files. Each split uses a separate random stream and different name stems. All three share a simulator. There is no independent field sample.
4. Include all proposed pairs under the default import policy, even those that appear exact. An error means the chosen payment ID differs from the source event, including cases with no true payment. Exclude unassigned, split, grouped and manually decided records. IDs, names, target labels, row positions and generator conditions are excluded from the model input. Numeric comparisons of names are allowed.
5. For each file, review the first 20% of proposed links, rounded up. All methods use the same budget and invoice-order tiebreak. Count the wrong proposals in those slots. The primary measure is that count divided by *all* wrong proposals (error recall). Dividing by inspected slots gives precision. All counts are pooled across files. We also check the full queue after reversing payment order.

## Results on the frozen test

There were 19,200 invoices, 11,534 one-to-one proposals and 1,581 wrong proposals. Rounding the budget up within each file gives **2,465 review slots**. The context rule won on development data and tied the additive rule here.

| Order | Errors in first slots | Error recall | Precision |
| --- | ---: | ---: | ---: |
| File order | 358 | 22.6% | 14.5% |
| Largest difference | 352 | 22.3% | 14.3% |
| Lowest matching score | 368 | 23.3% | 14.9% |
| Missing reference then lowest score | 621 | 39.3% | 25.2% |
| Additive risk checklist | 820 | 51.9% | 33.3% |
| Context rule | 820 | 51.9% | 33.3% |
| **Learned order** | **1,023** | **64.7%** | **41.5%** |

The model placed **203 more errors** inside the review budget. The recall difference was **+12.84 percentage points**. A paired bootstrap with 2,000 resamples of complete files within each group gave a 95% percentile interval of **+10.46 to +15.20 points**. This interval describes sampling variation under this generator. It cannot establish a real-world effect.

**558 wrong proposals still fell outside the first slots.** Of those first slots, 1,442 contained correct proposals. Review priority is not proof of error. The whole-ledger one-to-one F1 on these files stays at 0.735 in both orders (9,953 correct, 1,581 wrong and 5,611 missed true links). This file mix differs from the older v4 study. These results do not measure completed human reviews, matching accuracy gains or time saved.

| First proposals per file | Slots | Context rule | Learned order |
| --- | ---: | ---: | ---: |
| 10% | 1,329 | 32.9% | 45.7% |
| 20% | 2,465 | 51.9% | 64.7% |
| 40% | 4,774 | 75.7% | 83.9% |

| Condition at 20% | Context recall | Model recall |
| --- | ---: | ---: |
| Standard | 56.6% | 74.1% |
| Recurring charges | 39.7% | 53.4% |
| Slow settlements | 78.3% | 86.4% |
| Sparse records | 38.8% | 51.2% |
| All files with dates removed | 48.7% | 62.1% |
| All files with references removed | 34.7% | 47.7% |

Masking a field reruns the matcher and can change the available proposals. Those comparisons reuse the same files. No extra observations enter the primary interval. The model cleared the required three-point improvement and positive lower bound, with no group or masked condition losing more than three points.

As a secondary diagnostic the old v4 simulator yielded 438 of 784 errors in the first 1,009 slots, compared with 334 for the context rule. Its files are small and ceiling effects are larger. Those files informed the choice of task and are exploratory.

## Implementation

- [Signals](../src/core/reviewSignals.ts) include shared or missing references, name similarity, amount ratio, direction of discrepancy, repeated amounts by party, competing entries and payment timing. At least three unique shared references with valid dates are required to estimate typical settlement lag. A repeated pattern or atypical delay can be legitimate.
- [Training](../scripts/train-review.ts) fits 64 depth-three gradient-boosted trees to binary errors on 27,951 proposed pairs, of which 3,819 were wrong. It uses logistic loss, binned numeric features, L2 leaf regularization and a minimum leaf size of 55. [Local inference](../src/core/review.ts) sums the learned leaf updates. The score is an ordering margin with no calibrated probability claim.
- [Comparators](../scripts/review-metrics.ts) include two manual risk formulas using name, amount, timing and repetition signals. The context rule increases the weight of collisions when a shared reference is missing. The experiment compares these specific policies. Other rules or different features could do better.
- Imported suggestions are scored in a worker. AI review order is on for fresh imports and the dedicated example. Turn it off for file order. The original walkthrough starts in its original order. Pending links come first when AI ordering is enabled, followed by unassigned rows. Approved and automatically linked pairs are outside that view. Rank labels change with filters and remaining suggestions. The facts shown next to a suggestion describe the original file and are not causal model explanations. Restoring an older snapshot preserves the previous queue information.

## Reproduce locally

```sh
npm ci
npm run train:review
git diff --exit-code -- src/core/review-trees.json
npm run review:check
npm run review:transfer
npm test
npm run package
npx playwright install chromium --only-shell
npm run test:browser
```

To test independently labeled files, see the [private evaluation format](MODEL.md#run-a-private-comparison). Run `npm run field -- /path/to/local-batches.json`. The queue section reports aggregate review results at 20%. Use complete files and include invoices without payments. Never post raw data. Companies, time periods and billing practices can differ substantially from this generator. An independent study should compare actual mistakes caught and reviewer effort under both orders, including missed errors late in the queue.
