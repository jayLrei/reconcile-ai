# Assignment holdout

Thirty fictional cases were authored separately from the training generator and committed before the v3 matcher. Each case contains a label, invoice name, integer minor units, reference, expected zero-based payment index (null means abstain), then payments in the form [name, minor units, days from invoice, optional reference]. Dates are relative to 2025-06-01.

Labels describe intended payments in invented stories. Some cannot be inferred from the visible fields alone. Do not tune on this set or remove errors. Report missed payments, incorrect links, and false links on empty cases. Reversing payment order checks stability but adds no independent observations. This is an internal, separately authored test set. No real statements or independent human annotations were used.
