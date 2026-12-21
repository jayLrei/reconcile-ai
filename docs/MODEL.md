# Matching and evaluation

A link answers which payment belongs to an invoice. A balance answers how much remains. An approved $4,700 transfer against a $4,850 invoice still leaves a $150 difference. The app displays and exports both values.

## How an invoice gets a suggestion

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

The [demo](../src/core/demo.ts) contains a competing $1 transfer, four payment records missing references and four invoices with no corresponding payment. Expected payment IDs are fixed separately in [the test fixtures](../tests/scenarios.ts). Reversing the payment order produces the same assignments by ID.

| Method | Correct links | Wrong links | Missed links | Correctly left empty |
| --- | ---: | ---: | ---: | ---: |
| Unique reference lookup | 39 | 0 | 5 | 4 |
| Full pipeline including review suggestions | 44 | 0 | 0 | 4 |

Only 36 links are automatic. Eight await review. Four unpaired invoices and one extra payment make five further open rows. The gain here reflects the combined retrieval, ranking and allocation policy. It cannot isolate the effect of the classifier.

Ten additional hand-written cases exercise duplicates, competition in both directions, Korean names, competing deposits, reference conflicts and unrelated records. These cases protect known behavior. They are too few for a field accuracy estimate.

## Known failure modes

- Similar company names and recurring amounts can create plausible false links. Even unique references can be reused in the source systems.
- A true partial payment below half the invoice amount requires manual linking. Missing or broad keys can hide other valid pairs.
- Date proximity reflects the synthetic training assumptions. Delayed payments and unfamiliar naming conventions may perform differently.
- The matching policy favors unambiguous one-to-one links. It can leave a globally useful combination unresolved.
