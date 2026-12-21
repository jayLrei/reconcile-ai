# v4 comparison protocol

Freeze this protocol and the fixture generator before running the new test. This is a synthetic development exercise. It can disprove a broad claim of superiority. It cannot validate adoption, time saved or accuracy in production.

## Units and labels

Each independent batch has six invoices, including repeat customers, and a shuffled list of possible payments. The label is the source ID of the payment created for an invoice, or null when no payment was created. Additional distractors can be indistinguishable. There are three regimes of equal size, covering routine transfers, repeated charges and delayed settlement. The date-free and reference-free runs mask the same batches. They are paired stress tests and do not increase sample size. The generator never imports matching code, training examples or scores. Older examples and the 30 public v3 cases are diagnostics only.

- Development covers 60 batches per regime with seed 13007. Use this partition only to select the rules champion and the learned challenger.
- Final evaluation covers 300 batches per regime with seed 937441. Do not tune on these results. Use 2,000 paired bootstrap samples of whole batches within each regime with seed 911. Report the central 95% interval for the micro-F1 difference. This describes synthetic sampling variability under this simulator only.
- Retain the same candidate index, data validation, date window, entity checks, assignment policy, reference priority and 0.02 tie margin for all methods. Run both original and reversed payment order.
- Test amount ratio, the previous equal-weight rule (mean of name Dice, amount ratio and date proximity), and a hand rule using name 40%, amount 40%, date 20%, renormalizing when dates are missing. For the hand rule require 0.77 without reference. Use the existing minimum 0.5 for equal weights. Compare the original logistic scorer and a regularized challenger trained on v3 training pairs with date dropout. The new scorer uses the same raw features plus explicit missingness. Use the existing 0.5 missing-reference cutoff for learned models. Freeze all parameters before final scoring.
- Select each family's representative by highest mean of ordinary and date-masked development F1, breaking ties by higher ordinary precision, then declared order. Never select by test rank.

## Decision

Count exact source links, including review proposals. A wrong nonempty prediction counts as a false positive and also a missed link if a different payment is expected. Abstaining on a true link counts as a miss. Report precision, recall, F1, wrong automatic links and coverage. Split and consolidated allocations use separate regression cases. They are not one-to-one labels.

Promote the learned challenger only if its ordinary test F1 exceeds the chosen rule by at least 0.01, the paired lower bound is positive, precision drops by at most 0.01, date-free and reference-free F1 each drop by at most 0.02, and no additional wrong automatic links occur. Otherwise use the development-selected rule. Report all comparisons, even if another rule wins on test. Use the previous 30-case result only as a small secondary cross-check. No statistical claim extends to real bookkeeping.
