# Matching and evaluation

## A link and a balance answer different questions

A payment from Orbit Studio LLC can belong to Orbit Studio even if it is $150 short. Linking the records changes the match rate. It leaves the $150 variance in the table and export.

**Match rate** counts automatically matched and manually approved invoices, divided by all invoices. **Net difference** subtracts all payment amounts from all invoiced amounts, including unlinked records. Opposing differences can cancel out. Check the individual rows, even when the total is zero.

## Pair selection

1. Normalize names using Unicode NFKC, lowercase text, punctuation removal and selected corporate suffixes. Preserve the original names for review. Normalize references by removing spaces, hyphens and underscores and converting to uppercase.
2. Automatically link a pair only when the reference is present and unique in both inputs, both normalized names agree and both amounts agree.
3. Compute a logistic regression score for each remaining candidate. Keep pairs sharing a reference, plus pairs with name similarity of at least 0.48 and a model score of at least 0.5.
4. Keep up to eight candidates per invoice. Prefer reference matches, then higher scores. Greedily allocate the highest-ranked available pairs without reusing a payment.
5. Send suggestions to **Review** and keep unpaired records visible. A reviewer can reject any suggestion, unlink any accepted pair, or manually associate available records.

The review score is rounded to a scale of 0–100. It is an uncalibrated ranking signal. The explanation uses the actual field comparisons. It does not infer why a payment is short.

## Inputs to the classifier

| Input | Calculation |
| --- | --- |
| Name equality | Exact match after normalization |
| Name similarity | Sørensen–Dice coefficient on sets of padded two-character sequences |
| Reference agreement and conflict | Two indicators. Both are zero if either reference is missing |
| Amount equality | Equal values in integer minor units |
| Amount proximity | Smaller amount divided by the larger, rescaled from the range 0.8–1 and clipped at zero |
| Date proximity | Exponential decay around a payment three days after an invoice, with a 15-day scale. A missing date gets 0.35 |

See [features](../src/core/features.ts), [weights](../src/core/weights.json) and [allocation](../src/core/match.ts).

## Reproduce the experiment

```sh
npm ci
npm run train
npm run evaluate
```

The [fixture generator](../scripts/fixtures.ts) creates 4,000 training pairs and 1,200 evaluation pairs with separate seeds and separate sets of company names. It introduces missing references, alternative spellings, partial amounts and similar names belonging to different customers. Training minimizes logistic loss with L2 regularization on the non-intercept weights.

| Method | Precision | Recall | F1 |
| --- | ---: | ---: | ---: |
| Normalized name and exact amount | 0.847 | 0.363 | 0.508 |
| Logistic regression at 0.5 | 0.885 | 0.880 | 0.883 |

The classifier recorded 417 true positives, 54 false positives, 57 false negatives and 672 true negatives on these generated pairs. This test measures pair classification only. It excludes candidate allocation, manual decisions, file extraction and production accuracy. Both sets use the same generator and the same assumptions about timing and noise. Real results can differ substantially.

## Known failure modes

- Two businesses can share a normalized name. Very short names and reused references deserve extra care.
- The greedy allocation is sensitive to competing candidates and ties. Reject a pair to release its payment.
- One-to-many payments and credit notes require a different allocation policy.
- Input validation checks structure. It cannot verify whether a document is complete or a business record is genuine.
- User decisions stay in the current tab. They are never used to retrain the model.
