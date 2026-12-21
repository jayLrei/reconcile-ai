# Which matcher should ship?

The weighted rule still chooses payment links in v7. The [sequence model](QUARTERLY.md) adjusts review order for eligible long windows. A [separate review model](REVIEW.md) orders pending proposals after matching. The logistic model receives a comparison column in the [candidate view](https://jaylrei.github.io/reconcile-ai/?case=rank). It missed the promotion criteria. There is no evidence here that a learned matcher outperforms the stronger rules on real accounts.

[Interactive results](https://jaylrei.github.io/reconcile-ai/?case=evidence) · [Protocol](../evaluation/protocol.md) · [Full report](../evaluation/results.json) · [Source](../scripts/compare.ts)

## One-to-one evaluation

The [protocol and simulator](https://github.com/jayLrei/reconcile-ai/commit/11936c3) came first, followed by a [snapshot of the five methods](https://github.com/jayLrei/reconcile-ai/commit/b9202cb) before scoring the new test. This is an internal, synthetic experiment. The same developers designed the simulator and the methods. Development and test use distinct seeds and business suffixes but share the simulator and base names.

We used 180 development batches to select one rule and one model by average F1 over original and date-masked inputs. The weighted rule and date-dropout model won within their families. The final test contains 900 other batches with six invoices each. Routine transfers, repeated charges and delayed settlements have equal weight by batch count. Deposits can include delayed, partial, mislabeled, unrelated or indistinguishable transfers. A hidden source ID identifies the intended payment, or null if absent. Dates and references are masked on the same batches. Reversing the payment order must give identical decisions by ID for all five methods.

| Method | Precision | Recall | F1 | F1 without dates | F1 without references |
| --- | ---: | ---: | ---: | ---: | ---: |
| Amount ratio | 0.845 | 0.553 | 0.668 | 0.649 | 0.528 |
| Equal weights | 0.759 | 0.726 | 0.742 | 0.696 | **0.684** |
| Weighted rule | 0.792 | 0.699 | **0.743** | **0.699** | 0.680 |
| Original logistic | 0.770 | 0.595 | 0.671 | 0.631 | 0.547 |
| Logistic with date dropout | 0.765 | 0.630 | 0.691 | 0.622 | 0.581 |

Precision and recall use original inputs. Micro-F1 counts correct source links across all batches. A wrong payment on a positive invoice counts as both a false proposal and a missed true link. An absent proposal on a positive invoice counts as a miss. Correct abstentions contribute no F1 credit. These are pre-review results, including both proposed and exact pairs. They exclude group accuracy and human decisions.

The difference in F1 for the selected model minus the selected rule was **−0.0518**. The central 95% interval was **[−0.0607, −0.0422]**, from 2,000 paired resamples of whole batches within each regime. The interval describes variation under this simulator. Precision and both masking checks also failed the predefined requirements. Only the check for additional wrong automatic links passed, because all five methods share that pass. The two stronger rules are very close overall. We did not test superiority of one rule over the other.

## Where it fails

- The weighted rule proposed 3,773 links out of 5,400 invoices, with 2,989 correct, 784 incorrect and 1,287 missed true links. The challenger had 2,692 correct, 825 incorrect and 1,584 missed. Equal weights recovered 116 more true links than the weighted rule at the cost of 202 more incorrect proposals.
- On original inputs the weighted rule scored 0.909 F1 for routine transfers, 0.652 for repeats and 0.653 for delayed settlement. Repeat charges fell to **0.338** without dates. A shared name and amount rarely identify a billing period.
- In the original condition, 8 of 333 exact pairs would have linked the wrong payment under automatic mode. Uniqueness in one export cannot establish identity. **New imports require confirmation by default.** This prevents unattended confirmation, while leaving bad suggestions visible. The built-in sample demonstrates opt-in automatic mode.
- The model learned from a different pair generator. Masking dates in training improved ordinary test F1 over the original model, yet it scored lower when dates were missing. This test cannot isolate the causes. Bounded retrieval, learned features, thresholds and the generator all affect the outcome.

## Additional cutoff check

The frozen rule and model apply different minimum scores without a matching reference. After seeing the primary result we tested whether the conclusion depended on that choice. Each method independently selected one cutoff from 0.00 through 0.95 in steps of 0.05 using ordinary development F1, then precision, then the lower cutoff. The last column fixes the same cutoff for everyone. All other eligibility checks remain in force.

| Method | Selected cutoff | Test F1 | Test F1 at 0.50 |
| --- | ---: | ---: | ---: |
| Amount ratio | 0.65 | 0.669 | 0.668 |
| Equal weights | 0.00 | 0.742 | 0.742 |
| Weighted rule | 0.00 | 0.757 | 0.757 |
| Original logistic | 0.00 | 0.734 | 0.671 |
| Logistic with date dropout | 0.10 | 0.728 | 0.691 |

This is exploratory reuse of a known test. It does not change the release decision. A fresh benchmark is needed before claiming future improvements. See [the sensitivity script](../scripts/sensitivity.ts).

## Matching policy

1. Keep source strings. Normalize references by uppercasing and removing spaces, underscores and hyphens. Preserve explicit legal forms separately from the fuzzy name key. Recognized conflicts such as Atlas Co. and Atlas LLC are excluded from proposals. This is a heuristic with limited language and suffix coverage. It cannot identify every subsidiary or alias.
2. Reserve a unique reference on both sides only with equal integer amounts and matching normalized names and identity keys. When both dates exist, require a lag of 0–120 days. Missing dates bypass the window. Manual overrides for a date or company-form conflict require acknowledgment.
3. In remaining same-name groups up to 64 deposits, look for a unique two- or three-payment sum before ranking individual payments. Conflicting references and dates are filtered. Competing sums or overlapping claims may leave a row open. All group approvals require human review and balance in minor units. See the [interactive examples](https://jaylrei.github.io/reconcile-ai/?case=safety) and [tests](../tests/safeguards.test.ts).
4. Retrieve remaining payments by reference, name, amount and name prefix or suffix. Ignore buckets larger than 48. Exclude conflicting explicit references and amount ratios below 0.5. Require name bigram Dice of at least 0.30 with the same reference and 0.48 otherwise. Valid pairs can still be missed.
5. The weighted score uses 40% name Dice, 40% smaller-to-larger amount ratio and 20% timing proximity, which peaks at three days. Without dates, name and amount each get half. Equal weights average all three, with missing timing set to 0.35. Without a shared reference the weighted rule requires 0.77, the other strategies 0.50. A common nonempty reference adds one internally to give it priority. The UI omits this bonus.
6. Require mutual first choice and a lead greater than 0.02 on each side. A reviewer can override a link or leave it open. The comparison cards score the rule's eligible alternatives. The benchmark evaluates each full pipeline independently. Displayed scores are not probabilities.

A link and a balance answer separate questions. A confirmed $4,700 transfer against a $4,850 invoice still leaves a $150 difference. Check the original evidence before acting.

## Training and reproduction

Both models use 4,000 generated training pairs, seed 202612. The logistic features include name overlap, reference agreement and conflict, amount equality, amount ratio and timing. The challenger uses each training pair twice, once with timing masked and an explicit missing-date indicator. Both use L2 regularization and nonnegative amount coefficients. The model's ranking score multiplies the classifier output by the amount ratio. See [training](../scripts/train.ts), [features](../src/core/features.ts) and [scoring](../src/core/ranking.ts).

```sh
npm ci
npm run train
git diff --exit-code -- src/core/weights.json src/core/dropout.json
npm test
npm run compare
npm run sensitivity
npm run holdout
npm run evaluate
```

The comparison command recomputes every report entry and checks the deployed method. CI also checks retraining. The older 30 authored cases are regression diagnostics. F1 there was 0.625 for amount ratio, 0.850 for equal weights, 0.872 for the weighted rule, 0.821 for the original model and 0.718 for the challenger. The old 1,200-pair classifier experiment uses a training-like distribution. Its 0.883 F1 does not measure whole-ledger assignment. The bundled 48-invoice demo is a walkthrough.

## Run a private comparison

Use permissioned, independently labeled batches outside this repository. Keep disputed and split cases separate. Include all one-to-one eligible invoices, including missing payments, and all competing bank rows. Use stable opaque IDs and integer minor units in a single currency per batch. A label pairs each invoice ID with one payment ID or null. Each payment may be used once. Missing references and dates use empty strings. Supply dates as YYYY-MM-DD. See the [tiny schema example](../evaluation/format-example.json).

```sh
npm run field -- evaluation/format-example.json
npm run field -- /path/to/local-batches.json
```

The local command prints aggregate counts and rates. No rows are uploaded or written to a report. The auto and badAuto fields describe what optional automatic mode would do. The example tests the format only. Do not publish source data. Group results separately by organization and time period before generalizing. No independent accounting dataset or user study has validated this version.
