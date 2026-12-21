# Frozen test for review prioritization

## Question

Can a local model put more wrong one-to-one suggestions in front of a reviewer within a fixed review budget? A wrong proposal means the proposed bank source ID differs from the independently generated label, including an invoice with no true deposit. Use the released v4 weighted matcher and default import behavior. Include apparently exact proposals. Exclude abstentions, manual decisions, split and group rows from ranking. A queue reorder may never create, confirm, suppress or reassign links. Report ordinary whole-ledger F1 as an invariant.

The old 900-batch v4 results motivated this task. They are exploratory only. The new generator creates 48 invoices per file in four equally represented groups (ordinary, recurring, slow settlements, sparse evidence). Use 960 files for training and 200 for development. The 400 test files (19,200 invoices) use a new seed, a separate set of name stems and the same simulator. No field data or claims about time saved. Never use row positions, source IDs, name tokens, the group or generation parameters as model inputs. Train on proposed pairs only.

## Comparators and adoption

Compare invoice order, largest difference, lowest v4 score, missing reference then lowest score, and a manual risk score including repeat and competition signals. Lock the best rule on development micro recall of incorrect proposals at 20%. Include a supervised tree ensemble trained on the other split. Freeze implementation and weights before scoring the new test. Do not choose the comparator or tune after observing the test.

For each file rank its proposals. Inspect the first ceil(0.20 × proposal count). Ties use the same original invoice order for each method. Count errors in those slots divided by all wrong proposals (micro recall) and by slots (precision). At 10% and 40% repeat for context. Use 2,000 paired bootstrap resamples of complete files within group, fixed seed 60871. Report the central 95% percentile interval of the recall difference at 20%. Also report each group and repeat with both date columns empty and both reference columns empty on the same files. Reversing payment order must leave decisions and queue order invariant.

Enable the ML ordering only if it beats the selected rule by at least 3 percentage points at 20%, the lower interval bound exceeds zero, no group loses over 3 points and neither masked run loses over 3 points. Require identical underlying assignment results and zero new automatic confirmations. Otherwise retain a rule-based workflow. All extra analyses after the freeze are exploratory.
