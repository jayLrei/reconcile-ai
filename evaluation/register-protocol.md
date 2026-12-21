# Quarterly replay protocol

Freeze the fitted weights, cohort definitions and thresholds before looking at any outcomes for the reserved periods. Release evaluation uses the original v6 matcher. The second stage only orders its existing proposals.

## Source and chronology

Use public [West Hollywood](https://www.weho.org/Home/Components/News/News/4434/) Demand Register extracts. Read the nine payment and invoice columns listed in [the downloader](../scripts/register-fetch.ts). The five registers covering July 2020 through June 2025 were examined previously. They are development data. Fit a regularized logistic second stage on the first twelve quarters, July 2020 through June 2023. Fit both payment-period and document-date views using only records issued within this training window. These views can repeat the same transaction. Later development results informed the design.

Reserve the earlier period July 2016 through June 2020 and the later period July 2025 through June 2026 until the candidate is frozen. Report backward and forward transfer separately and pooled. Use records with issue dates inside each block. Report coverage when files are incomplete. These are temporal checks in **one city**, with repeated vendors possible across years. Only the last block tests forward transfer.

Use Issued checks and exclude invalid data, nonpositive amounts and ambiguous invoice keys. Require consistent issuer-side vendor identity, date and check number, and a unique vendor/invoice key within each block. Preserve amount discrepancies and late dates. Group checks with multiple distinct invoices only in the separate mixed stress test and sum their paid amounts. A whole check allocated to only one member of that group is an incorrect one-to-one proposal.

## Workloads and metrics

1. Primary. One billed record per check, sorted independently on each side, grouped into calendar quarters by issue date as in the original v6 audit. This reconstructs closed batches with known counterparts. The selection uses future payment information. Individual bank transactions, clearing dates, unmatched debt and independent payer names are unavailable.
2. Sensitivity. Rebuild quarter membership by invoice date for invoices and check date for payments. A missing counterpart in that quarter has no correct link. The outer edges of each block are censored. Also run mixed quarters and the original monthly replay.
3. The payment side gets no invoice reference. Keep only the original reference on invoices. Hide source IDs from ranking. Require the same proposals and AI order after reversing the payment input. Compare at ceil(20% of one-to-one proposals) per batch, also reporting 10% and 40%. Measure wrong links inside those slots as a proportion of all proposed errors. Include the six v6 rules, original AI, and a new rule that prioritizes date-rank conflicts or amount discrepancies and uses the risk checklist to break ties. Also mask position features at inference as a diagnostic. This is not an independently retrained ablation.
4. Compute paired percentile intervals using 2,000 quarter resamples with seed 7093. Resample whole time periods. Intervals are descriptive because repeated vendors and adjacent periods can be dependent.

## Decision

Enable the second stage by default only on dated batches with at least 100 entries per side, no payment-side references and a payment date span of at least 45 days. All other files retain v6 scoring. The gate requires at least 12 reserved quarters and 100 errors, a pooled quarterly gain of at least 3 percentage points over v6 AI, a positive lower bound of the paired interval, at least as many detected errors as the previous risk checklist and no drop larger than two points versus v6 AI on the document-date and mixed tests. Publish the new rule comparison even if it wins. No claim of AI superiority over that comparator unless the respective interval excludes zero in favor of AI. If the gate fails, keep the existing default.

Publish only summary counts, fitted coefficients and reproducibility code. Never commit source rows or individual identifiers.
