# Matching and evaluation

A link answers which payment belongs to an invoice. A balance answers how much remains. An approved $4,700 transfer against a $4,850 invoice still leaves a $150 difference. The app displays and exports both values.

## How an invoice gets a suggestion

When both dates are present, payments earlier than the invoice or more than 120 days later are excluded from both automatic and suggested links. This is a review policy. Organizations may have valid prepayments or longer terms. A reviewer can inspect those rows and manually link a single pair after a warning. Missing dates bypass this check.

1. Normalize names with Unicode NFKC, case folding, punctuation removal and selected Korean and English company markers. Uppercase references and remove spaces, underscores and hyphens. Preserve the source strings for review.
2. Auto-link only a reference that is present and unique on each side when the normalized names and integer amounts also agree.
3. Retrieve remaining candidates by reference, name, amount, name prefix or name suffix. Skip any key with more than 48 available payments. The [index](../src/core/indexes.ts) can miss a valid pair when no selective key survives.
4. Reject conflicting explicit references and amount ratios below 0.5. Require a name Dice similarity of at least 0.30 with a matching reference or 0.48 without one.
5. Multiply the logistic classifier output by the smaller amount divided by the larger amount. A pair missing a reference needs a resulting score of at least 0.5. Internally, add one to candidates with an equal nonempty reference to prioritize them. The displayed score omits this priority bonus.
6. Keep a suggestion only if both records prefer each other and each has a lead greater than 0.02 over the next eligible candidate, if any. Competing records stay open. A person can assign the remaining rows.

The UI rounds the ranking score to a 0–100 scale. It measures similarity and has no calibrated probability interpretation. Business thresholds and the 48-record cap are engineering choices. A strong score cannot establish that money was received or that a balance was settled.

## Reproduce the model

```sh
npm ci
npm run train
npm run evaluate
npm test
```

The [generator](../scripts/fixtures.ts) produces 4,000 training pairs with seed 202612 and 1,200 evaluation pairs with seed 74191. The two sets use different names and share the same generator. Examples include suffixes, altered spellings, missing identifiers, conflicting references, differing amounts and dates.

[Training](../scripts/train.ts) runs 1,500 full-batch gradient steps with L2 regularization. The feature vector includes an intercept, normalized name equality, Dice similarity of padded character bigram sets, two reference indicators, exact amount equality, amount ratio and date proximity. Proximity decays exponentially with distance from a three-day lag on a 15-day scale. A missing date gets 0.35.

The two amount coefficients are constrained to be nonnegative. The fitted proximity coefficient is zero. The separate ratio multiplier makes similar amounts rank higher when the other features agree. Inspect the [weights](../src/core/weights.json), [features](../src/core/features.ts) and [ranking code](../src/core/ranking.ts). Reviewer decisions never train the model.

## Experiment 1 · Independent pairs

There are 474 positive and 726 negative pairs. Each approach sees the same pairs. The classifier uses a 0.5 threshold before retrieval, ratio discounting and assignment.

| Method | True positives | False positives | False negatives | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Normalized name and amount | 172 | 31 | 302 | 0.847 | 0.363 | 0.508 |
| Same reference or normalized name and amount | 338 | 38 | 136 | 0.899 | 0.713 | 0.795 |
| Raw logistic classifier | 417 | 54 | 57 | 0.885 | 0.880 | 0.883 |

The classifier recovers 79 more positive pairs than the stronger rule and also introduces 16 more false positives. This trade-off motivates human review of model suggestions. These synthetic results cannot establish production accuracy.

## Experiment 2 · Complete assignments

The [demo](../src/core/demo.ts) contains a competing $1 transfer, nine payment records missing references and competing equal-amount transfers. The demo has 48 invoices and 50 payments. Four invoices have no eligible one-to-one link, including a split and a consolidated payment. Expected payment IDs are fixed separately in [the test fixtures](../tests/scenarios.ts). Reversing the payment order produces the same assignments by ID.

| Method | Correct links | Wrong links | Missed links | Correctly left empty |
| --- | ---: | ---: | ---: | ---: |
| Unique reference lookup | 39 | 0 | 5 | 4 |
| Full pipeline including review suggestions | 44 | 0 | 0 | 4 |

Only 36 links are automatic. Eight await review. Four unpaired invoices and six free payments make ten further open rows. The review queue initially shows 18 entries. Confirmed allocations are evaluated separately through source-preservation tests. The gain here reflects the combined retrieval, ranking and allocation policy. It cannot isolate the effect of the classifier.

Ten additional hand-written cases exercise duplicates, competition in both directions, Korean names, competing deposits, reference conflicts and unrelated records. These cases protect known behavior. They are too few for a field accuracy estimate.

## Experiment 3 · Does the model change assignments?

Run `npm run holdout`. The [30 scenarios](../evaluation/holdout.json) were written separately from the generator and [committed before v3 changes](https://github.com/jayLrei/reconcile-ai/commit/d853c92). Each contains one invoice and one or more competing payments. Nineteen have an intended link. Eleven should be left open. Some include dates or business names that are deliberately misleading. These are fictional, internally authored labels. They are neither field data nor feedback from accounting staff.

The exact lookup requires a single result from reference equality or name-plus-amount equality. The rules and model runs share retrieval, time limits, amount floors, name gates, reference priority, abstention margin and two-way assignment. Rules rank eligible records by amount ratio. The model multiplies this by the logistic score and applies the same eligibility threshold of 0.5 to that combined score when the reference is missing.

| Assignment method | Correct links | Wrong links | Missed links | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Exact lookup | 5 | 6 | 14 | 0.455 | 0.263 | 0.333 |
| Rules with amount ranking | 10 | 3 | 9 | 0.769 | 0.526 | 0.625 |
| Model with the same rules | 16 | 4 | 3 | 0.800 | 0.842 | 0.821 |

Picking the wrong payment when another payment is correct adds both a false positive and a false negative. Reversing input order is a stability check, so it contributes no extra observations. The model suggests six more correct links and one more wrong link than the rules. It misses the true but late payer in one case, mistakes three branches or subsidiaries for the buyer and misses two genuine links with insufficient visible evidence. The evaluation script prints each error. These 30 cases are now a regression set. Future tuning needs another untouched evaluation set.

In the [Capsule example](https://jaylrei.github.io/reconcile-ai/?case=rank), the three $4,300 transfers have no reference. Amount ranking ties. Scoring picks the transfer four days after the invoice for review. The comparison screen shows the evidence, and the reviewer may still select a different record. On the demo, the rules assign 43 correct pairs and one wrong pair. The model suggests or assigns 44 correct pairs with zero wrong pairs. Both runs are measured before any manual allocations.

## Known failure modes

- Similar company names and recurring amounts can create plausible false links. Even unique references can be reused in the source systems.
- A true partial payment below half the invoice amount requires manual linking. Missing or broad keys can hide other valid pairs.
- Date proximity reflects the synthetic training assumptions. Delayed payments and unfamiliar naming conventions may perform differently.
- Automatic matching considers one-to-one links. The split helper looks for a unique, exact two-payment sum among at most 64 eligible, same-name, reference-compatible payments. A person confirms every group and any fee. Many-to-many allocation and automatic fee inference are unsupported.
