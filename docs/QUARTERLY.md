# Why the quarterly queue changed

[Interactive results](https://jaylrei.github.io/reconcile-ai/?lang=en&case=quarter) · [한국어](https://jaylrei.github.io/reconcile-ai/?lang=ko&case=quarter) · [Frozen protocol](../evaluation/register-protocol.md) · [Aggregate results](../evaluation/register-results.json)

Reconcile AI proposes a link between a bill and a payment, then ranks pending proposals for review. **Error recall at 20%** counts the share of all incorrect proposals that appear in the first fifth of each queue, rounded up. Matching, approval and CSV export are unchanged in v7. A reviewer still has to recognize and fix the mistake.

## What went wrong in v6

We replayed the original 23,077 single-invoice checks from July 2020 through June 2025. On monthly batches v6 surfaced 415 of 488 errors, ahead of the risk checklist's 365. On quarterly batches the matcher had more potential counterparts. It produced 20,340 proposals, including 1,121 errors. Of these, **641 linked to a check from a different payment month**. In 364 cases a previously correct monthly link became wrong.

| Error type on these 20 development quarters | Total | v6 first 20% | Checklist first 20% | v7 first 20% |
| --- | ---: | ---: | ---: | ---: |
| Same normalized name and amount, repeated | 868 | 458 | 612 | 867 |
| Different amounts | 253 | 116 | 10 | 253 |
| All | 1,121 | 574 | 622 | 1,120 |

The checklist's 154-link advantage on repeats outweighed v6's 106-link advantage on amount differences. Repeated equal-amount proposals grew from 2,203 monthly to 5,796 quarterly. The tree model counted repetitions and measured the time between dates. It had no signal for the position of a bill relative to other bills with the same name and amount. A February bill and a payment three days later can look plausible even if the payment covers January.

## What changed

The [sequence features](../src/core/sequence.ts) compare date ranks on each side within normalized name and amount groups. Tied days share a rank interval. Overlapping intervals never trigger a sequence conflict. A typical delay is estimated only when at least 20 uniquely paired name and amount groups have plausible lags. These are hints, not settlement decisions. Payments may legitimately arrive out of order.

A [regularized logistic model](../scripts/fit-sequence.ts) combines the v6 tree margin with repetition, chronology, amount competition and delay features. It was fitted on July 2020 through June 2023 using both payment-quarter and document-date views. Its 21,563 training examples include repeated observations of transactions. All five development years informed the design. The [candidate and criteria](https://github.com/jayLrei/reconcile-ai/commit/f5914923ec798b2783cbf3e384b0bff3d2a23c44) were frozen before loading the five reserved registers.

The additional stage activates only for **100 or more entries per side, dates on every record, no usable payment-side references and a payment span of at least 45 days**. Other files retain v6 scoring. In an eligible import choose **Compare orders** to try v6 AI or the sequence rule. That rule prioritizes date-order conflicts and amount differences, then uses the existing risk checklist to break ties. The comparison screens for the original small synthetic examples retain their original behavior. Reimport old snapshots to apply new scoring.

## Results on reserved dates

The two reserved periods cover 20 calendar quarters, with 22,969 qualifying checks. Sixteen quarters precede training. Four follow development. Some vendors can recur across years. Only the latter four test forward transfer. August 2019 had no eligible single-check observations.

| Batch construction | Errors | Review slots | v6 AI | Risk checklist | Sequence rule | v7 AI |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Same payment quarter | 1,384 | 4,095 | 726 | 731 | 1,379 | **1,383** |
| Each document's own quarter | 1,767 | 3,211 | 784 | 753 | 1,221 | **1,532** |
| Grouped payments included | 3,162 | 4,317 | 1,760 | 877 | **3,115** | 3,035 |
| Same payment month | 612 | 4,185 | 534 | 463 | **612** | 534 |

**Same payment quarter** recreates the original comparison. The matcher proposed 20,435 links and left 2,534 invoices unpaired. v7 surfaced 1,383 of 1,384 errors (99.93%) in 4,095 slots. The other 2,712 slots contained correct proposals. This high recall is specific to a closed set of already-paid bills. The same source supplies both names and nearly all amounts match. In the earlier period v7 surfaced 1,143 of 1,144 errors. In the later period it surfaced 240 of 240. Compared with the new rule, the pooled difference was only four errors. The 95% paired interval included zero (0.00 to +0.61 percentage points). These results establish no clear advantage over the new rule for closed batches.

**Separate document dates** better reflect a quarterly cutoff. A bill dated March and paid in April can have no valid payment in the March file. v7 reached 86.70% versus 69.10% for the sequence rule, a net 311 additional errors. The paired interval was +8.85 to +26.58 points. On the later four quarters alone the counts were 259 and 230 of 280. Masking position inputs at inference brought the pooled v7 count down to 1,462. This sensitivity check does not isolate a causal effect.

**Grouped payments** count a full check allocated to only one constituent invoice as an error. Here the sequence rule led by 80 errors (98.51% versus 95.98%). On short monthly batches v7 deliberately retains v6 and the standalone rule also led. The sequence rule is also selectable for shorter files that satisfy the row, reference and date requirements. A post-freeze audit corrected the standalone rule calculation for short windows. Its original implementation skipped date ranking whenever the AI fallback was active. This correction changed monthly rule counts only. Quarter results and the model coefficients remained unchanged.

The [release gate](../evaluation/register-protocol.md) passed versus v6. No score measures bank reconciliation accuracy, dollars saved or reviewer time. The errors are the app's reconstruction mistakes, not evidence of wrongdoing by the city. Data from additional institutions and independently collected bank statements remain untested.

## Public sources and reproduction

[West Hollywood's open data program](https://www.weho.org/Home/Components/News/News/4434/) publishes vendor payment records. Each source supplies both sides of the reconstruction. The check issue date can precede clearance. These exports do not include an independent bank feed or a representative set of unpaid invoices.

| Use | City Demand Register datasets |
| --- | --- |
| Earlier test | [2016–17](https://data.weho.org/d/jaed-p39k), [2017–18](https://data.weho.org/d/cz69-a684), [2018–19](https://data.weho.org/d/by9g-vc9g), [2019–20](https://data.weho.org/d/yjid-9pyh) |
| Development | [2020–21](https://data.weho.org/d/7kgt-b5t8), [2021–22](https://data.weho.org/d/yai6-dpmb), [2022–23](https://data.weho.org/d/e46y-98wp), [2022–24](https://data.weho.org/d/b8ph-69yc), [2024–25](https://data.weho.org/d/y2yz-icwv) |
| Later test | [2025–26](https://data.weho.org/d/5d72-njxw) |

The register titles can overlap. Issue dates determine membership. The [loader](../scripts/registers.ts) uses issued checks with positive amounts, valid dates, consistent payee information and unique vendor/invoice keys within each block. Invoice numbers remain only on invoices. The app receives separate date-sorted lists with unrelated IDs. It never receives check IDs, vendor codes or the source relationship as a feature. The source link is used only to determine training targets and evaluate predictions.

```sh
npm ci
npm run registers:fetch
npm run registers:fit-check
npm run registers:check
```

Fetching requires internet access. The script downloads nine columns per dataset to the Git-ignored `evaluation/private/weho-v6/` directory. No register rows are bundled in the app or published here. Both checks recompute and compare against committed files. Re-fetches may differ if the city revises the source or changes row order. Compare the source hashes in the JSON before interpreting a mismatch. CI runs offline invariants and synthetic UI tests without depending on the external catalog.
